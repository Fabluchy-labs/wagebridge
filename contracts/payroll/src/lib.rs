#![no_std]

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, token::TokenClient, Address, Env, String,
    Vec,
};

const MAX_BATCH_SIZE: u32 = 50;
const MAX_BATCH_ID_LEN: u32 = 64;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payment {
    pub recipient: Address,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    TrustedToken,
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
    /// Pin one trusted token contract at deployment. This configuration is
    /// immutable in this version; changing it requires a reviewed upgrade.
    pub fn __constructor(env: &Env, trusted_token: Address) {
        env.storage().instance().set(&DataKey::TrustedToken, &trusted_token);
    }

    /// Execute an employer-authorized batch of payments in the deployment's
    /// configured token. A failed transfer rolls the entire Soroban
    /// transaction back, including the replay marker.
    pub fn execute_payroll(
        env: Env,
        employer: Address,
        token: Address,
        batch_id: String,
        payments: Vec<Payment>,
    ) {
        employer.require_auth();

        let trusted_token: Address = env
            .storage()
            .instance()
            .get(&DataKey::TrustedToken)
            .expect("trusted token not configured");
        if token != trusted_token {
            panic!("untrusted token");
        }

        if batch_id.is_empty() || batch_id.len() > MAX_BATCH_ID_LEN {
            panic!("invalid batch id length");
        }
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

        let token_client = TokenClient::new(&env, &trusted_token);
        for i in 0..payments.len() {
            let payment = payments.get(i).unwrap();
            token_client.transfer(&employer, &payment.recipient, &payment.amount);
        }

        PayrollBatch {
            employer: employer.clone(),
            batch_id: batch_id.clone(),
            token: trusted_token,
            payment_count: payments.len(),
        }
        .publish(&env);

        let persistent = env.storage().persistent();
        persistent.set(&batch_key, &true);

        // Persistent replay markers can still be archived after their TTL.
        // They may require restoration from the Soroban Expired State Stack.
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
