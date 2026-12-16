use super::*;
use soroban_sdk::{testutils::Address as _, token::StellarAssetClient};

fn register_contract(env: &Env, trusted_token: &Address) -> Address {
    env.register(WageBridgePayroll, (trusted_token.clone(),))
}

#[test]
fn executes_payroll_and_blocks_replay() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let recipient_one = Address::generate(&env);
    let recipient_two = Address::generate(&env);
    let token_admin = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(token_admin);
    let contract_id = register_contract(&env, &token_id);
    StellarAssetClient::new(&env, &token_id).mint(&employer, &1_000);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let batch_id = String::from_str(&env, "nov-2026");
    let payments = Vec::from_array(&env, [
        Payment { recipient: recipient_one.clone(), amount: 250 },
        Payment { recipient: recipient_two.clone(), amount: 300 },
    ]);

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
    let employer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    StellarAssetClient::new(&env, &token_id).mint(&employer, &500);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let batch_id = String::from_str(&env, "replay-test");
    let payments = Vec::from_array(&env, [Payment { recipient, amount: 100 }]);
    client.execute_payroll(&employer, &token_id, &batch_id, &payments);
    client.execute_payroll(&employer, &token_id, &batch_id, &payments);
}

#[test]
#[should_panic]
fn rejects_payroll_without_employer_authorization() {
    let env = Env::default();
    let employer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    StellarAssetClient::new(&env, &token_id).mint(&employer, &500);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(&env, [Payment { recipient, amount: 100 }]);
    client.execute_payroll(
        &employer,
        &token_id,
        &String::from_str(&env, "unauthorized-test"),
        &payments,
    );
}

#[test]
#[should_panic(expected = "untrusted token")]
fn rejects_token_not_configured_at_deployment() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let trusted = env.register_stellar_asset_contract(Address::generate(&env));
    let other_token = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &trusted);
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(&env, [
        Payment { recipient: Address::generate(&env), amount: 1 },
    ]);
    client.execute_payroll(
        &employer,
        &other_token,
        &String::from_str(&env, "wrong-token"),
        &payments,
    );
}

#[test]
#[should_panic(expected = "invalid batch id length")]
fn rejects_empty_batch_id() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(&env, [
        Payment { recipient: Address::generate(&env), amount: 1 },
    ]);
    client.execute_payroll(&employer, &token_id, &String::from_str(&env, ""), &payments);
}

#[test]
#[should_panic(expected = "invalid batch id length")]
fn rejects_batch_id_longer_than_sixty_four_bytes() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(&env, [
        Payment { recipient: Address::generate(&env), amount: 1 },
    ]);
    let long_id = String::from_str(&env, "this-batch-id-is-deliberately-longer-than-sixty-four-bytes-for-testing");
    client.execute_payroll(&employer, &token_id, &long_id, &payments);
}

#[test]
#[should_panic(expected = "payment amount must be positive")]
fn rejects_zero_amount() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(&env, [
        Payment { recipient: Address::generate(&env), amount: 0 },
    ]);
    client.execute_payroll(
        &employer, &token_id, &String::from_str(&env, "bad-zero"), &payments,
    );
}

#[test]
#[should_panic(expected = "duplicate payroll recipient")]
fn rejects_duplicate_recipients() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let recipient = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let payments = Vec::from_array(&env, [
        Payment { recipient: recipient.clone(), amount: 100 },
        Payment { recipient, amount: 200 },
    ]);
    client.execute_payroll(
        &employer, &token_id, &String::from_str(&env, "bad-duplicate"), &payments,
    );
}

#[test]
fn rejects_insufficient_balance_and_rolls_back_entire_batch() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let recipient_one = Address::generate(&env);
    let recipient_two = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    StellarAssetClient::new(&env, &token_id).mint(&employer, &150);

    let client = WageBridgePayrollClient::new(&env, &contract_id);
    let batch_id = String::from_str(&env, "insufficient-balance-rollback");
    let payments = Vec::from_array(&env, [
        Payment { recipient: recipient_one.clone(), amount: 100 },
        Payment { recipient: recipient_two.clone(), amount: 100 },
    ]);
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
    env.cost_estimate().budget().reset_unlimited();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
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
        assert_eq!(token.balance(&payments.get(i).unwrap().recipient), 1);
    }
    assert!(client.is_batch_processed(&employer, &batch_id));
}

#[test]
#[should_panic(expected = "invalid batch size")]
fn rejects_batch_size_of_fifty_one() {
    let env = Env::default();
    env.mock_all_auths();
    let employer = Address::generate(&env);
    let token_id = env.register_stellar_asset_contract(Address::generate(&env));
    let contract_id = register_contract(&env, &token_id);
    let mut payments = Vec::new(&env);
    for _ in 0..51 {
        payments.push_back(Payment {
            recipient: Address::generate(&env),
            amount: 1,
        });
    }
    let client = WageBridgePayrollClient::new(&env, &contract_id);
    client.execute_payroll(
        &employer, &token_id, &String::from_str(&env, "too-many-payments"), &payments,
    );
}
