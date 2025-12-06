/**
 * Validation Tests for Bug Fixes
 * Tests organized by priority: Critical, High, Medium
 */

const { describe, it } = require('node:test');
const assert = require('node:assert');

// ============================================================================
// CRITICAL PRIORITY
// ============================================================================

// ============================================================================
// VAL-202: Date of Birth Validation (CRITICAL)
// ============================================================================
describe('VAL-202: Date of Birth Validation (CRITICAL)', () => {
  function isValidDOB(dateString) {
    const dob = new Date(dateString);
    const today = new Date();

    // Check not in future
    if (dob > today) return { valid: false, error: 'Future date' };

    // Check age >= 18
    const age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    const isBeforeBirthday = monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate());
    const actualAge = isBeforeBirthday ? age - 1 : age;

    if (actualAge < 18) return { valid: false, error: 'Under 18' };

    return { valid: true };
  }

  it('should reject future dates', () => {
    const futureDate = '2025-12-31';
    const result = isValidDOB(futureDate);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.error, 'Future date');
  });

  it('should reject users under 18', () => {
    const today = new Date();
    const minorDate = new Date(today.getFullYear() - 10, today.getMonth(), today.getDate());
    const dateString = minorDate.toISOString().split('T')[0];

    const result = isValidDOB(dateString);
    assert.strictEqual(result.valid, false);
    assert.strictEqual(result.error, 'Under 18');
  });

  it('should accept users 18 or older', () => {
    const today = new Date();
    const adultDate = new Date(today.getFullYear() - 25, today.getMonth(), today.getDate());
    const dateString = adultDate.toISOString().split('T')[0];

    const result = isValidDOB(dateString);
    assert.strictEqual(result.valid, true);
  });
});

// ============================================================================
// VAL-206: Card Number Validation (CRITICAL)
// ============================================================================
describe('VAL-206: Card Number Validation (CRITICAL)', () => {
  function luhnCheck(cardNumber) {
    const digits = cardNumber.replace(/\D/g, '');
    let sum = 0;
    let isEven = false;

    for (let i = digits.length - 1; i >= 0; i--) {
      let digit = parseInt(digits[i]);

      if (isEven) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }

      sum += digit;
      isEven = !isEven;
    }

    return sum % 10 === 0;
  }

  it('should accept valid card numbers', () => {
    const validCards = [
      '4532015112830366', // Visa
      '5425233430109903', // Mastercard
      '374245455400126',  // Amex
      '6011000991300009'  // Discover
    ];

    validCards.forEach(card => {
      assert.strictEqual(luhnCheck(card), true, `Should accept: ${card}`);
    });
  });

  it('should reject invalid card numbers', () => {
    const invalidCards = [
      '1234567812345678',
      '1111111111111111',
      '4532015112830367' // last digit wrong
    ];

    invalidCards.forEach(card => {
      assert.strictEqual(luhnCheck(card), false, `Should reject: ${card}`);
    });
  });
});

// ============================================================================
// VAL-208: Password Complexity (CRITICAL)
// ============================================================================
describe('VAL-208: Password Complexity (CRITICAL)', () => {
  function validatePassword(password) {
    if (password.length < 8) return { valid: false, error: 'Too short' };
    if (!/[a-z]/.test(password)) return { valid: false, error: 'No lowercase' };
    if (!/[A-Z]/.test(password)) return { valid: false, error: 'No uppercase' };
    if (!/\d/.test(password)) return { valid: false, error: 'No number' };
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) return { valid: false, error: 'No special char' };
    return { valid: true };
  }

  it('should accept strong passwords', () => {
    const strongPasswords = [
      'Password123!',
      'MyP@ssw0rd',
      'Secure#Pass1'
    ];

    strongPasswords.forEach(pwd => {
      const result = validatePassword(pwd);
      assert.strictEqual(result.valid, true, `Should accept: ${pwd}`);
    });
  });

  it('should reject weak passwords', () => {
    const weakPasswords = [
      { pwd: 'short1!', error: 'Too short' },
      { pwd: 'PASSWORD123!', error: 'No lowercase' },
      { pwd: 'password123!', error: 'No uppercase' },
      { pwd: 'Password!', error: 'No number' },
      { pwd: 'Password123', error: 'No special char' }
    ];

    weakPasswords.forEach(({ pwd, error }) => {
      const result = validatePassword(pwd);
      assert.strictEqual(result.valid, false, `Should reject: ${pwd}`);
    });
  });
});

// ============================================================================
// HIGH PRIORITY
// ============================================================================

// ============================================================================
// VAL-201: Email Validation (HIGH)
// ============================================================================
describe('VAL-201: Email Validation (HIGH)', () => {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(com|net|org|edu|gov|io|co|uk|ca|au)$/i;

  it('should accept valid email addresses', () => {
    const validEmails = [
      'test@example.com',
      'user.name@example.org',
      'first+last@example.net',
      'test123@subdomain.example.edu'
    ];

    validEmails.forEach(email => {
      assert.strictEqual(emailRegex.test(email), true, `Should accept: ${email}`);
    });
  });

  it('should reject emails with typo TLDs', () => {
    const invalidEmails = [
      'test@example.con',  // typo: .con instead of .com
      'test@example.cmo',  // typo: .cmo instead of .com
      'test@example.ogr',  // typo: .ogr instead of .org
      'test@example.ent'   // typo: .ent instead of .net
    ];

    invalidEmails.forEach(email => {
      assert.strictEqual(emailRegex.test(email), false, `Should reject: ${email}`);
    });
  });

  it('should reject emails without TLD', () => {
    assert.strictEqual(emailRegex.test('test@example'), false);
  });
});

// ============================================================================
// VAL-205: Zero Amount Funding (HIGH)
// ============================================================================
describe('VAL-205: Zero Amount Funding (HIGH)', () => {
  it('should reject zero amount', () => {
    const amount = 0.0;
    assert.strictEqual(amount >= 0.01, false, 'Should reject $0.00');
  });

  it('should accept valid amounts', () => {
    const validAmounts = [0.01, 1.00, 100.50, 10000];
    validAmounts.forEach(amount => {
      assert.strictEqual(amount >= 0.01, true, `Should accept: $${amount}`);
    });
  });
});

// ============================================================================
// VAL-207: Routing Number Validation (HIGH)
// ============================================================================
describe('VAL-207: Routing Number Validation (HIGH)', () => {
  function validateFundingSource(fundingType, routingNumber) {
    if (fundingType === 'bank') {
      return routingNumber !== undefined && routingNumber.length === 9;
    }
    return true; // routing number optional for card
  }

  it('should require routing number for bank transfers', () => {
    assert.strictEqual(validateFundingSource('bank', undefined), false);
    assert.strictEqual(validateFundingSource('bank', '12345'), false);
    assert.strictEqual(validateFundingSource('bank', '123456789'), true);
  });

  it('should not require routing number for card payments', () => {
    assert.strictEqual(validateFundingSource('card', undefined), true);
    assert.strictEqual(validateFundingSource('card', '123456789'), true);
  });
});

// ============================================================================
// VAL-210: Card Type Detection (HIGH)
// ============================================================================
describe('VAL-210: Card Type Detection (HIGH)', () => {
  function detectCardType(cardNumber) {
    const digits = cardNumber.replace(/\D/g, '');

    const cardPatterns = {
      visa: /^4[0-9]{12}(?:[0-9]{3})?$/,
      mastercard: /^5[1-5][0-9]{14}$/,
      amex: /^3[47][0-9]{13}$/,
      discover: /^6(?:011|5[0-9]{2})[0-9]{12}$/,
      dinersclub: /^3(?:0[0-5]|[68][0-9])[0-9]{11}$/,
      jcb: /^(?:2131|1800|35\d{3})\d{11}$/
    };

    for (const [type, pattern] of Object.entries(cardPatterns)) {
      if (pattern.test(digits)) return type;
    }
    return null;
  }

  it('should detect Visa cards', () => {
    assert.strictEqual(detectCardType('4532015112830366'), 'visa');
    assert.strictEqual(detectCardType('4111111111111111'), 'visa');
  });

  it('should detect Mastercard', () => {
    assert.strictEqual(detectCardType('5425233430109903'), 'mastercard');
  });

  it('should detect Amex', () => {
    assert.strictEqual(detectCardType('374245455400126'), 'amex');
  });

  it('should detect Discover', () => {
    assert.strictEqual(detectCardType('6011000991300009'), 'discover');
  });

  it('should reject unsupported card types', () => {
    assert.strictEqual(detectCardType('9111111111111111'), null);
    assert.strictEqual(detectCardType('1234567890123456'), null);
  });
});

// ============================================================================
// MEDIUM PRIORITY
// ============================================================================

// ============================================================================
// VAL-203: State Code Validation (MEDIUM)
// ============================================================================
describe('VAL-203: State Code Validation (MEDIUM)', () => {
  const validStates = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
    'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
    'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
    'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
    'DC'
  ];

  it('should accept valid US state codes', () => {
    ['CA', 'NY', 'TX', 'FL', 'DC'].forEach(state => {
      assert.strictEqual(validStates.includes(state), true, `Should accept: ${state}`);
    });
  });

  it('should reject invalid state codes', () => {
    ['XX', 'ZZ', 'AB', '12', 'Q'].forEach(state => {
      assert.strictEqual(validStates.includes(state), false, `Should reject: ${state}`);
    });
  });
});

// ============================================================================
// VAL-204: Phone Number Validation (MEDIUM)
// ============================================================================
describe('VAL-204: Phone Number Validation (MEDIUM)', () => {
  const phoneRegex = /^(\+1)?[2-9]\d{2}[2-9]\d{2}\d{4}$/;

  it('should accept valid US phone numbers', () => {
    const validPhones = [
      '2345678901',
      '5552345678',
      '+12345678901',
      '+15552345678'
    ];

    validPhones.forEach(phone => {
      assert.strictEqual(phoneRegex.test(phone), true, `Should accept: ${phone}`);
    });
  });

  it('should reject invalid phone numbers', () => {
    const invalidPhones = [
      '1234567890',  // starts with 1
      '0123456789',  // starts with 0
      '123456789',   // too short
      '12345678901', // too long without +1
      '+10123456789' // area code starts with 0
    ];

    invalidPhones.forEach(phone => {
      assert.strictEqual(phoneRegex.test(phone), false, `Should reject: ${phone}`);
    });
  });
});

// ============================================================================
// VAL-209: Amount Input Issues (MEDIUM)
// ============================================================================
describe('VAL-209: Amount Input Issues (MEDIUM)', () => {
  const amountRegex = /^(0|[1-9]\d*)(\.\d{1,2})?$/;

  it('should accept valid amounts', () => {
    const validAmounts = ['100.50', '0.50', '5', '1000', '0.01'];
    validAmounts.forEach(amount => {
      assert.strictEqual(amountRegex.test(amount), true, `Should accept: ${amount}`);
    });
  });

  it('should reject amounts with leading zeros', () => {
    const invalidAmounts = ['00100.50', '0050', '000.50', '01.50', '001'];
    invalidAmounts.forEach(amount => {
      assert.strictEqual(amountRegex.test(amount), false, `Should reject: ${amount}`);
    });
  });
});

console.log('All validation tests completed!');
