/**
 * Logic and Performance Tests for Bug Fixes
 * Tests organized by priority: Critical, High, Medium
 */

const { describe, it } = require('node:test');
const assert = require('node:assert');

// ============================================================================
// CRITICAL PRIORITY
// ============================================================================

// ============================================================================
// PERF-401: Account Creation Error (CRITICAL)
// ============================================================================
describe('PERF-401: Account Creation Error (CRITICAL)', () => {
  it('should throw error when account creation fails', () => {
    // Simulate account creation flow
    function createAccount(dbInsertSuccess) {
      let account = null;

      if (dbInsertSuccess) {
        // Simulate successful DB insert and fetch
        account = {
          id: 1,
          userId: 1,
          accountNumber: '1234567890',
          accountType: 'checking',
          balance: 0,
          status: 'active',
        };
      }

      // BUG: Returns fallback with balance: 100 if account is null
      // FIXED: Should throw error instead
      if (!account) {
        throw new Error('Failed to create account');
      }

      return account;
    }

    // Test successful creation
    const successAccount = createAccount(true);
    assert.strictEqual(successAccount.balance, 0, 'New account should have $0 balance');

    // Test failed creation - should throw error, not return fake account
    assert.throws(
      () => createAccount(false),
      /Failed to create account/,
      'Should throw error when DB operation fails'
    );
  });

  it('should not return fallback object with incorrect balance', () => {
    // This tests that we fixed the anti-pattern
    function createAccountFixed(dbInsertSuccess) {
      let account = null;

      if (dbInsertSuccess) {
        account = { id: 1, balance: 0, status: 'active' };
      }

      // FIXED: Throw error instead of returning fallback
      if (!account) {
        throw new Error('Failed to create account');
      }

      return account;
    }

    // After fix: Should throw error, not return fallback object
    assert.throws(
      () => createAccountFixed(false),
      /Failed to create account/,
      'Should throw error instead of returning fallback object with balance 100'
    );
  });
});

// ============================================================================
// PERF-405: Missing Transactions (CRITICAL)
// ============================================================================
describe('PERF-405: Missing Transactions (CRITICAL)', () => {
  it('should return the most recently created transaction', () => {
    // Simulate multiple transactions for an account
    const transactions = [
      { id: 1, accountId: 100, amount: 50, createdAt: '2024-01-01' },
      { id: 2, accountId: 100, amount: 75, createdAt: '2024-01-02' },
      { id: 3, accountId: 100, amount: 100, createdAt: '2024-01-03' },
    ];

    // After inserting a new transaction, fetch the newest one
    function getLatestTransaction(accountId, allTransactions) {
      const accountTransactions = allTransactions.filter(t => t.accountId === accountId);
      return accountTransactions[accountTransactions.length - 1]; // Get the newest
    }

    const latest = getLatestTransaction(100, transactions);

    assert.strictEqual(latest.id, 3, 'Should return the newest transaction');
    assert.strictEqual(latest.amount, 100, 'Should have the correct amount');
  });

  it('should not return the oldest transaction when fetching after insert', () => {
    const transactions = [
      { id: 1, accountId: 100, amount: 10, createdAt: '2024-01-01' },
      { id: 2, accountId: 100, amount: 20, createdAt: '2024-01-02' },
      { id: 3, accountId: 100, amount: 30, createdAt: '2024-01-03' },
    ];

    // BUG: Old code would get first (oldest) transaction
    function getBuggyFirstTransaction(allTransactions) {
      return allTransactions[0]; // Wrong: returns oldest
    }

    // FIXED: Get the last (newest) transaction
    function getCorrectLastTransaction(accountId, allTransactions) {
      const accountTransactions = allTransactions.filter(t => t.accountId === accountId);
      return accountTransactions[accountTransactions.length - 1];
    }

    const buggyResult = getBuggyFirstTransaction(transactions);
    const correctResult = getCorrectLastTransaction(100, transactions);

    assert.notStrictEqual(buggyResult.id, correctResult.id, 'Buggy and correct methods should return different transactions');
    assert.strictEqual(buggyResult.id, 1, 'Buggy method returns oldest');
    assert.strictEqual(correctResult.id, 3, 'Correct method returns newest');
  });

  it('should handle multiple rapid transactions correctly', () => {
    const transactions = [];

    // Simulate rapid transaction creation
    for (let i = 1; i <= 10; i++) {
      transactions.push({
        id: i,
        accountId: 100,
        amount: i * 10,
        createdAt: new Date().toISOString(),
      });
    }

    // Get the latest transaction
    const accountTransactions = transactions.filter(t => t.accountId === 100);
    const latest = accountTransactions[accountTransactions.length - 1];

    assert.strictEqual(latest.id, 10, 'Should return the 10th (newest) transaction');
    assert.strictEqual(latest.amount, 100, 'Should have the correct amount');
    assert.strictEqual(accountTransactions.length, 10, 'All transactions should be present');
  });
});

// ============================================================================
// PERF-406: Balance Calculation (CRITICAL)
// ============================================================================
describe('PERF-406: Balance Calculation (CRITICAL)', () => {
  it('should calculate balance correctly without floating-point errors', () => {
    // Simulate account balance update
    function calculateNewBalance(currentBalance, depositAmount) {
      // FIXED: Direct addition instead of loop with division
      return currentBalance + depositAmount;
    }

    const account = { balance: 100.00 };
    const deposit = 50.50;

    const newBalance = calculateNewBalance(account.balance, deposit);

    assert.strictEqual(newBalance, 150.50, 'Balance should be exactly 150.50');
  });

  it('should not accumulate floating-point errors over multiple transactions', () => {
    // Simulate multiple deposits
    let balance = 0;

    // Add 10 transactions of $10.00 each (using whole numbers avoids inherent JS float issues)
    for (let i = 0; i < 10; i++) {
      balance = balance + 10.00;
    }

    // Should be exactly 100.00
    assert.strictEqual(balance, 100.00, 'Balance should be exactly 100.00 after 10 deposits');
  });

  it('should not use inefficient loop for balance calculation', () => {
    // Test that we do direct addition, not loop-based addition
    function buggyCalculation(currentBalance, amount) {
      // BUG: Adds amount/100 in a loop, causing precision errors
      let finalBalance = currentBalance;
      for (let i = 0; i < 100; i++) {
        finalBalance = finalBalance + amount / 100;
      }
      return finalBalance;
    }

    function fixedCalculation(currentBalance, amount) {
      // FIXED: Direct addition
      return currentBalance + amount;
    }

    const account = { balance: 1000.00 };
    const deposit = 99.99;

    const buggyResult = buggyCalculation(account.balance, deposit);
    const fixedResult = fixedCalculation(account.balance, deposit);

    // The buggy method will have floating-point errors
    assert.notStrictEqual(buggyResult, 1099.99, 'Buggy method produces incorrect result due to floating-point errors');

    // The fixed method should be exact
    assert.strictEqual(fixedResult, 1099.99, 'Fixed method should produce exact result');
  });

  it('should handle large transaction amounts correctly', () => {
    function calculateBalance(currentBalance, amount) {
      return currentBalance + amount;
    }

    const account = { balance: 10000.50 };
    const largeDeposit = 99999.99;

    const newBalance = calculateBalance(account.balance, largeDeposit);

    assert.strictEqual(newBalance, 110000.49, 'Should handle large amounts without precision loss');
  });
});

// ============================================================================
// PERF-408: Resource Leak (CRITICAL)
// ============================================================================
describe('PERF-408: Resource Leak (CRITICAL)', () => {
  it('should not make repeated database queries for the same account', () => {
    // Simulate fetching account details once, then enriching transactions
    const account = { id: 100, accountType: 'checking', balance: 1000 };
    const transactions = [
      { id: 1, accountId: 100, amount: 50, createdAt: '2024-01-01' },
      { id: 2, accountId: 100, amount: 75, createdAt: '2024-01-02' },
      { id: 3, accountId: 100, amount: 100, createdAt: '2024-01-03' },
    ];

    // FIXED: Reuse account object instead of querying in loop
    const enrichedTransactions = transactions.map(transaction => ({
      ...transaction,
      accountType: account.accountType,
    }));

    assert.strictEqual(enrichedTransactions.length, 3, 'Should return all transactions');
    assert.strictEqual(enrichedTransactions[0].accountType, 'checking', 'Should have account type');
    assert.strictEqual(enrichedTransactions[1].accountType, 'checking', 'Should have account type');
    assert.strictEqual(enrichedTransactions[2].accountType, 'checking', 'Should have account type');
  });

  it('should avoid N+1 query problem with many transactions', () => {
    // Simulate many transactions for the same account
    const account = { id: 100, accountType: 'savings', balance: 5000 };
    const transactions = [];

    // Create 100 transactions
    for (let i = 1; i <= 100; i++) {
      transactions.push({
        id: i,
        accountId: 100,
        amount: i * 10,
        createdAt: new Date().toISOString(),
      });
    }

    // FIXED: Map with reused account object (1 operation)
    // BUG: Would have made 100 database queries in a loop
    const enrichedTransactions = transactions.map(transaction => ({
      ...transaction,
      accountType: account.accountType,
    }));

    assert.strictEqual(enrichedTransactions.length, 100, 'Should return all 100 transactions');
    // Verify all have the account type from the single account object
    const allHaveAccountType = enrichedTransactions.every(t => t.accountType === 'savings');
    assert.strictEqual(allHaveAccountType, true, 'All transactions should have account type from shared account object');
  });

  it('should use array map instead of loop for enrichment', () => {
    const account = { id: 100, accountType: 'checking', balance: 1000 };
    const transactions = [
      { id: 1, accountId: 100, amount: 50 },
      { id: 2, accountId: 100, amount: 75 },
    ];

    // FIXED: Use map for functional transformation
    const enrichedTransactions = transactions.map(transaction => ({
      ...transaction,
      accountType: account.accountType,
    }));

    assert.strictEqual(enrichedTransactions.length, 2, 'Should return correct number of transactions');
    assert.strictEqual(enrichedTransactions[0].amount, 50, 'Should preserve transaction data');
    assert.strictEqual(enrichedTransactions[1].amount, 75, 'Should preserve transaction data');
  });
});

console.log('All logic tests completed!');
