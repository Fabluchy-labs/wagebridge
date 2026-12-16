use super::*;
use soroban_sdk::{testutils::Address as _, token::StellarAssetClient};

#[test]
fn executes_payroll_and_blocks_replay() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let recipient_one = Address::generate(&env);
    let recipient_two = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(token_admin.clone());

    let token_admin_client = StellarAssetClient::new(&env, &token_id);
    token_admin_client.mint(&employer, &1_000);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let batch_id = String::from_str(&env, "nov-2026");
    let payments = Vec::from_array(
        &env,
        [
            Payment { recipient: recipient_one.clone(), amount: 250 },
            Payment { recipient: recipient_two.clone(), amount: 300 },
        ],
    );

    client.execute_payroll(&employer, &token_id, &batch_id, &payments);

    let token = TokenClient::new(&env, &token_id);
    assert_eq!(token.balance(&recipient_one), 250);
    assert_eq!(token.balance(&recipient_two), 300);
    assert_eq!(token.balance(&employer), 450);
    assert!(client.is_batch_processed(&employer, &batch_id));
}

#[test]
#[should_panic(expected = "payroll batch already processed")]
fn rejects_replaying_a_processed_batch() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(token_admin);
    StellarAssetClient::new(&env, &token_id).mint(&employer, &500);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let batch_id = String::from_str(&env, "replay-test");
    let payments = Vec::from_array(
        &env,
        [Payment { recipient, amount: 100 }],
    );

    client.execute_payroll(&employer, &token_id, &batch_id, &payments);
    // The second invocation must fail before making another token transfer.
    client.execute_payroll(&employer, &token_id, &batch_id, &payments);
}

#[test]
#[should_panic]
fn rejects_payroll_without_employer_authorization() {
    // Deliberately do not mock authorization. A funded employer and valid
    // token ensure the invocation can only fail because require_auth is unmet.
    let env = Env::default();
    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(token_admin);
    StellarAssetClient::new(&env, &token_id).mint(&employer, &500);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(
        &env,
        [Payment { recipient, amount: 100 }],
    );

    client.execute_payroll(
        &employer,
        &token_id,
        &String::from_str(&env, "unauthorized-test"),
        &payments,
    );
}

#[test]
#[should_panic(expected = "payment amount must be positive")]
fn rejects_zero_amount() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let token = Address::generate(&env);
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(
        &env,
        [Payment { recipient, amount: 0 }],
    );

    client.execute_payroll(
        &employer,
        &token,
        &String::from_str(&env, "bad-zero"),
        &payments,
    );
}

#[test]
#[should_panic(expected = "duplicate payroll recipient")]
fn rejects_duplicate_recipients() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let token = Address::generate(&env);
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(
        &env,
        [
            Payment { recipient: recipient.clone(), amount: 100 },
            Payment { recipient, amount: 200 },
        ],
    );

    client.execute_payroll(
        &employer,
        &token,
        &String::from_str(&env, "bad-duplicate"),
        &payments,
    );
}

#[test]
fn rejects_insufficient_balance_and_rolls_back_entire_batch() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let recipient_one = Address::generate(&env);
    let recipient_two = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(token_admin);

    // The employer can cover the first payment, but not both payments.
    StellarAssetClient::new(&env, &token_id).mint(&employer, &150);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let batch_id = String::from_str(&env, "insufficient-balance-rollback");
    let payments = Vec::from_array(
        &env,
        [
            Payment { recipient: recipient_one.clone(), amount: 100 },
            Payment { recipient: recipient_two.clone(), amount: 100 },
        ],
    );

    // The invocation must fail, and Soroban transaction atomicity must undo
    // the first transfer as well as leave the replay marker unset.
    let result = client.try_execute_payroll(&employer, &token_id, &batch_id, &payments);
    assert!(result.is_err());

    let token = TokenClient::new(&env, &token_id);
    assert_eq!(token.balance(&employer), 150);
    assert_eq!(token.balance(&recipient_one), 0);
    assert_eq!(token.balance(&recipient_two), 0);
    assert!(!client.is_batch_processed(&employer, &batch_id));
}

#[test]
fn accepts_maximum_batch_size_of_fifty() {
    let env = Env::default();
    // A full 50-transfer batch is intentionally more expensive than the
    // default unit-test budget. Disable the artificial test budget so this
    // test measures the contract's batch-size behavior, not host limits.
    env.cost_estimate().budget().reset_unlimited();
    env.mock_all_auths();

    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(token_admin);
    StellarAssetClient::new(&env, &token_id).mint(&employer, &50);

    let mut payments = Vec::new(&env);
    for _ in 0..50 {
        payments.push_back(Payment {
            recipient: Address::generate(&env),
            amount: 1,
        });
    }

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let batch_id = String::from_str(&env, "maximum-fifty");
    client.execute_payroll(&employer, &token_id, &batch_id, &payments);

    let token = TokenClient::new(&env, &token_id);
    assert_eq!(token.balance(&employer), 0);
    for i in 0..50 {
        let payment = payments.get(i).unwrap();
        assert_eq!(token.balance(&payment.recipient), 1);
    }
    assert!(client.is_batch_processed(&employer, &batch_id));
}

#[test]
#[should_panic(expected = "invalid batch size")]
fn rejects_batch_size_of_fifty_one() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(WageBridgePayroll, ());
    let employer = Address::generate(&env);
    let token = Address::generate(&env);
    let mut payments = Vec::new(&env);
    for _ in 0..51 {
        payments.push_back(Payment {
            recipient: Address::generate(&env),
            amount: 1,
        });
    }

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    client.execute_payroll(
        &employer,
        &token,
        &String::from_str(&env, "too-many-payments"),
        &payments,
    );
}
