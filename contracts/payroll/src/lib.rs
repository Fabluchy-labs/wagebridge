#![no_std]

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, token::TokenClient, Address, Env, String,
    Vec,
};

const MAX_BATCH_SIZE: u32 = 50;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payment {
    pub recipient: Address,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    ProcessedBatch(Address, String),
}

#[contractevent]
pub struct PayrollBatch {
    #[topic]
    pub employer: Address,
    #[topic]
    pub batch_id: String,
    pub token: Address,
    pub payment_count: u32,
}

#[contract]
pub struct WageBridgePayroll;

#[contractimpl]
impl WageBridgePayroll {
    /// Execute an employer-authorized batch of token payments.
    ///
    /// The employer must authorize this contract invocation and the nested
    /// token transfers. All transfers and the processed-batch marker are part
    /// of one Soroban transaction: a failed transfer rolls the transaction back.
    pub fn execute_payroll(
        env: Env,
        employer: Address,
        token: Address,
        batch_id: String,
        payments: Vec<Payment>,
    ) {
        employer.require_auth();

        if payments.is_empty() || payments.len() > MAX_BATCH_SIZE {
            panic!("invalid batch size");
        }

        let batch_key = DataKey::ProcessedBatch(employer.clone(), batch_id.clone());
        if env.storage().persistent().has(&batch_key) {
            panic!("payroll batch already processed");
        }

        // Validate the entire batch before making any external token calls.
        for i in 0..payments.len() {
            let payment = payments.get(i).unwrap();
            if payment.amount <= 0 {
                panic!("payment amount must be positive");
            }
            if payment.recipient == employer {
                panic!("employer cannot be a payroll recipient");
            }
            for j in 0..i {
                let earlier = payments.get(j).unwrap();
                if earlier.recipient == payment.recipient {
                    panic!("duplicate payroll recipient");
                }
            }
        }

        let token_client = TokenClient::new(&env, &token);
        for i in 0..payments.len() {
            let payment = payments.get(i).unwrap();
            token_client.transfer(&employer, &payment.recipient, &payment.amount);
        }

        // The token contract already emits one standard transfer event per
        // recipient. Emit one compact payroll-level event for the whole batch
        // to associate those transfers with the employer and batch ID without
        // doubling event volume for large payrolls.
        PayrollBatch {
            employer: employer.clone(),
            batch_id: batch_id.clone(),
            token: token.clone(),
            payment_count: payments.len(),
        }
        .publish(&env);

        // Stored only after all transfers succeed. Soroban transaction atomicity
        // rolls this write back if any transfer fails.
        let persistent = env.storage().persistent();
        persistent.set(&batch_key, &true);

        // Keep the replay marker alive for the maximum TTL currently allowed
        // by the network. Persistent entries can still expire and may need
        // restoration from the Soroban Expired State Stack after that period.
        let max_ttl = env.storage().max_ttl();
        persistent.extend_ttl(&batch_key, max_ttl, max_ttl);
    }

    pub fn is_batch_processed(env: Env, employer: Address, batch_id: String) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::ProcessedBatch(employer, batch_id))
    }
}

#[cfg(test)]
mod test;
