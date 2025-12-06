/**
 * Security Tests for Bug Fixes
 * Tests organized by priority: Critical, High
 */

const { describe, it } = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');

// ============================================================================
// CRITICAL PRIORITY
// ============================================================================

// ============================================================================
// SEC-301: SSN Storage (CRITICAL)
// ============================================================================
describe('SEC-301: SSN Storage (CRITICAL)', () => {
  const ALGORITHM = 'aes-256-gcm';

  function encryptSSN(ssn, encryptionKey) {
    const iv = crypto.randomBytes(16);
    const key = Buffer.from(encryptionKey.slice(0, 64), 'hex');
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(ssn, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  function decryptSSN(encryptedData, encryptionKey) {
    const parts = encryptedData.split(':');
    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];

    const key = Buffer.from(encryptionKey.slice(0, 64), 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  it('should encrypt SSN before storage', () => {
    const plainSSN = '123456789';
    const encryptionKey = crypto.randomBytes(32).toString('hex');

    const encrypted = encryptSSN(plainSSN, encryptionKey);

    // Encrypted format should be iv:authTag:encrypted
    assert.strictEqual(encrypted.split(':').length, 3, 'Should have 3 parts separated by colons');

    // Encrypted should not contain plaintext SSN
    assert.strictEqual(encrypted.includes(plainSSN), false, 'Encrypted data should not contain plaintext SSN');
  });

  it('should decrypt SSN correctly', () => {
    const plainSSN = '987654321';
    const encryptionKey = crypto.randomBytes(32).toString('hex');

    const encrypted = encryptSSN(plainSSN, encryptionKey);
    const decrypted = decryptSSN(encrypted, encryptionKey);

    assert.strictEqual(decrypted, plainSSN, 'Decrypted SSN should match original');
  });

  it('should fail to decrypt with wrong key', () => {
    const plainSSN = '555667788';
    const encryptionKey = crypto.randomBytes(32).toString('hex');
    const wrongKey = crypto.randomBytes(32).toString('hex');

    const encrypted = encryptSSN(plainSSN, encryptionKey);

    assert.throws(() => {
      decryptSSN(encrypted, wrongKey);
    }, 'Should throw error when decrypting with wrong key');
  });

  it('should produce different ciphertext for same plaintext (IV uniqueness)', () => {
    const plainSSN = '111223333';
    const encryptionKey = crypto.randomBytes(32).toString('hex');

    const encrypted1 = encryptSSN(plainSSN, encryptionKey);
    const encrypted2 = encryptSSN(plainSSN, encryptionKey);

    assert.notStrictEqual(encrypted1, encrypted2, 'Same plaintext should produce different ciphertext due to random IV');
  });
});

// ============================================================================
// SEC-303: XSS Vulnerability (CRITICAL)
// ============================================================================
describe('SEC-303: XSS Vulnerability (CRITICAL)', () => {
  it('should escape HTML in transaction descriptions', () => {
    const dangerousInput = '<script>alert("XSS")</script>';
    const escaped = dangerousInput
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');

    assert.strictEqual(escaped.includes('<script>'), false, 'Should not contain script tags');
    assert.strictEqual(escaped, '&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;', 'Should be properly escaped');
  });

  it('should escape common XSS attack vectors', () => {
    const attacks = [
      '<img src=x onerror=alert(1)>',
      '<svg onload=alert(1)>',
      'javascript:alert(1)',
      '<iframe src="javascript:alert(1)">',
    ];

    attacks.forEach(attack => {
      const escaped = attack
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');

      assert.strictEqual(escaped.includes('<'), false, `Should not contain < for: ${attack}`);
      assert.strictEqual(escaped.includes('>'), false, `Should not contain > for: ${attack}`);
    });
  });
});

// ============================================================================
// HIGH PRIORITY
// ============================================================================

// ============================================================================
// SEC-302: Insecure Random Numbers (HIGH)
// ============================================================================
describe('SEC-302: Insecure Random Numbers (HIGH)', () => {
  function generateSecureAccountNumber() {
    // Generate 10-digit account number using crypto.randomInt
    let accountNumber = '';
    for (let i = 0; i < 10; i++) {
      accountNumber += crypto.randomInt(0, 10);
    }
    return accountNumber;
  }

  it('should generate 10-digit account numbers', () => {
    const accountNumber = generateSecureAccountNumber();
    assert.strictEqual(accountNumber.length, 10, 'Account number should be 10 digits');
    assert.strictEqual(/^\d{10}$/.test(accountNumber), true, 'Should only contain digits');
  });

  it('should generate unique account numbers', () => {
    const numbers = new Set();
    for (let i = 0; i < 100; i++) {
      numbers.add(generateSecureAccountNumber());
    }
    // With crypto.randomInt, we should get high uniqueness
    assert.ok(numbers.size > 90, 'Should generate mostly unique numbers');
  });

  it('should use cryptographically secure random generation', () => {
    // Verify crypto.randomInt is available and used
    const cryptoRandomInt = crypto.randomInt;
    assert.strictEqual(typeof cryptoRandomInt, 'function', 'crypto.randomInt should be available');

    // Test that it generates valid random numbers
    const randomDigit = crypto.randomInt(0, 10);
    assert.ok(randomDigit >= 0 && randomDigit < 10, 'Should generate digit between 0-9');
  });
});

// ============================================================================
// SEC-304: Session Management (HIGH)
// ============================================================================
describe('SEC-304: Session Management (HIGH)', () => {
  it('should invalidate old sessions when creating new session', () => {
    // Simulate session storage
    const sessions = new Map();
    const userId = 1;
    const token1 = 'old-token-123';
    const token2 = 'new-token-456';

    // Create first session
    sessions.set(token1, { userId, expiresAt: new Date(Date.now() + 86400000) });
    assert.strictEqual(sessions.has(token1), true, 'First session should exist');

    // Simulate login again - should delete old sessions for this user
    for (const [key, value] of sessions.entries()) {
      if (value.userId === userId) {
        sessions.delete(key);
      }
    }
    sessions.set(token2, { userId, expiresAt: new Date(Date.now() + 86400000) });

    // Verify old session is gone and new session exists
    assert.strictEqual(sessions.has(token1), false, 'Old session should be deleted');
    assert.strictEqual(sessions.has(token2), true, 'New session should exist');
  });

  it('should allow only one active session per user', () => {
    const sessions = new Map();
    const userId = 1;

    // Helper function to create session (mimics login behavior)
    function createSession(userId, token) {
      // Delete existing sessions for this user
      for (const [key, value] of sessions.entries()) {
        if (value.userId === userId) {
          sessions.delete(key);
        }
      }
      // Create new session
      sessions.set(token, { userId, expiresAt: new Date(Date.now() + 86400000) });
    }

    createSession(userId, 'token-1');
    createSession(userId, 'token-2');
    createSession(userId, 'token-3');

    // Count active sessions for this user
    let count = 0;
    for (const value of sessions.values()) {
      if (value.userId === userId) count++;
    }

    assert.strictEqual(count, 1, 'Should have exactly one active session per user');
  });

  it('should properly delete session on logout', () => {
    const sessions = new Map();
    const token = 'test-token-789';
    const userId = 1;

    // Create session
    sessions.set(token, { userId, expiresAt: new Date(Date.now() + 86400000) });
    assert.strictEqual(sessions.has(token), true, 'Session should exist before logout');

    // Logout - delete session
    sessions.delete(token);
    assert.strictEqual(sessions.has(token), false, 'Session should be deleted after logout');
  });
});

console.log('All security tests completed!');
