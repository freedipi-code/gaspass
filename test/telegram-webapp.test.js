const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  isHttpsUrl,
  isTelegramDeepLink,
  normalizeMiniAppUrl,
  resolvePublicUrl,
  verifyTelegramInitData,
} = require('../src/telegram-webapp');

function signInitData(paramsObj, botToken) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(paramsObj)) {
    params.set(k, v);
  }
  const pairs = [];
  for (const [k, v] of params.entries()) {
    pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(pairs.join('\n')).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

test('normalizeMiniAppUrl adds https and strips trailing slashes', () => {
  assert.equal(normalizeMiniAppUrl(''), '');
  assert.equal(normalizeMiniAppUrl('shop.example.com/'), 'https://shop.example.com');
  assert.equal(normalizeMiniAppUrl('https://shop.example.com/miniapp/'), 'https://shop.example.com/miniapp');
  assert.equal(isHttpsUrl('https://shop.example.com'), true);
  assert.equal(isHttpsUrl('http://localhost:3000'), false);
});

test('resolvePublicUrl ignores t.me links and selects valid server domain', () => {
  assert.equal(isTelegramDeepLink('https://t.me/MyBot/Shop'), true);
  assert.equal(isTelegramDeepLink('https://shop.example.com'), false);
  assert.equal(
    resolvePublicUrl('t.me/MyBot/Shop', '', 'shop.example.com/'),
    'https://shop.example.com'
  );
  assert.equal(resolvePublicUrl('https://t.me/MyBot/Shop'), '');
  assert.equal(isHttpsUrl('https://t.me/MyBot/Shop'), false);
});

test('verifyTelegramInitData accepts valid signed initData and rejects tampering', () => {
  const botToken = '123456:ABCDEF-test-token';
  const authDate = String(Math.floor(Date.now() / 1000));
  const initData = signInitData({
    auth_date: authDate,
    query_id: 'AAHdF6IQAAAAAN0XohDhrOrc',
    user: JSON.stringify({ id: 987654321, first_name: 'Alice', last_name: 'Doe', username: 'alicedoe' }),
  }, botToken);

  const user = verifyTelegramInitData(initData, botToken);
  assert.deepEqual(user, {
    id: '987654321',
    username: 'alicedoe',
    fullName: 'Alice Doe',
  });

  // Tampered initData must fail
  assert.equal(verifyTelegramInitData(initData.replace('alicedoe', 'mallory'), botToken), null);
  // Wrong bot token must fail
  assert.equal(verifyTelegramInitData(initData, '999999:wrong-token'), null);
});
