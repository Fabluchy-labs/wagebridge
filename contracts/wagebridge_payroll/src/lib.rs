#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype,
    token, Address, BytesN, Env, Vec,
};

const MAX_RECIPIENTS: u32 = 50;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum PayrollError {
    EmptyBatch = 1,
    TooManyRecipients = 2,
    RecipientAmountMismatch = 3,
    InvalidAmount = 4,
    DuplicateRecipient = 5,
    BatchAlreadyProcessed = 6,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    ProcessedBatch(Address, BytesN<32>),
}

#[contractevent]
pub struct PayrollBatchPaid {
    #[topic]
    pub employer: Address,
    #[topic]
    pub batch_id: BytesN<32>,
    pub token: Address,
    pub recipient_count: u32,
}

#[contract]
pub struct WageBridgePayroll;

#[contractimpl]
impl WageBridgePayroll {
    /// Atomically pays a bounded payroll batch from the employer's token balance.
    ///
    /// The employer must authorize this invocation and each nested token transfer.
    /// All transfers and the processed-batch marker roll back if any transfer fails.
    pub fn pay_batch(
        env: Env,
        employer: Address,
        token_address: Address,
        batch_id: BytesN<32>,
        recipients: Vec<Address>,
        amounts: Vec<i128>,
    ) -> Result<(), PayrollError> {
        let count = recipients.len();

        if count == 0 {
            return Err(PayrollError::EmptyBatch);
        }
        if count > MAX_RECIPIENTS {
            return Err(PayrollError::TooManyRecipients);
        }
        if count != amounts.len() {
            return Err(PayrollError::RecipientAmountMismatch);
        }

        let batch_key = DataKey::ProcessedBatch(employer.clone(), batch_id.clone());
        if env.storage().persistent().has(&batch_key) {
            return Err(PayrollError::BatchAlreadyProcessed);
        }

        for i in 0..count {
            let amount = amounts.get(i).unwrap();
            if amount <= 0 {
                return Err(PayrollError::InvalidAmount);
            }

            let recipient = recipients.get(i).unwrap();
            for j in 0..i {
                if recipients.get(j).unwrap() == recipient {
                    return Err(PayrollError::DuplicateRecipient);
                }
            }
        }

        employer.require_auth();

        let token_client = token::TokenClient::new(&env, &token_address);
        for i in 0..count {
            let recipient = recipients.get(i).unwrap();
            let amount = amounts.get(i).unwrap();
            token_client.transfer(&employer, &recipient, &amount);
        }

        // Persistent storage prevents the same employer/batch ID being paid twice.
        // Soroban rolls this write back if the transaction fails.
        env.storage().persistent().set(&batch_key, &true);

        PayrollBatchPaid {
            employer,
            batch_id,
            token: token_address,
            recipient_count: count,
        }
        .publish(&env);

        Ok(())
    }

    /// Returns whether this employer's batch ID has already been processed.
    pub fn is_batch_processed(
        env: Env,
        employer: Address,
        batch_id: BytesN<32>,
    ) -> bool {
        let key = DataKey::ProcessedBatch(employer, batch_id);
        env.storage().persistent().has(&key)
    }
}
