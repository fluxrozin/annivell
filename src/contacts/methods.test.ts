import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STRINGS } from '../i18n/strings.ts';
import { mailUrl, methodLabel, phoneUrl, toMethods } from './methods.ts';

test('電話番号は数字だけにして渡し、数字にできない番号ではかけない', () => {
  assert.equal(phoneUrl('000-0000-0000'), 'tel:00000000000');
  assert.equal(phoneUrl('+81 (0) 00.0000.0000'), 'tel:+810000000000');
  assert.equal(phoneUrl('０００－００００－００００'), 'tel:00000000000');
  assert.equal(phoneUrl('00-0000-0000 内線12'), 'tel:0000000000');
  assert.equal(phoneUrl('000-0000 ext. 5'), 'tel:0000000');
  assert.equal(phoneUrl('\u202a000-0000\u202c'), 'tel:0000000');
  for (const text of ['1-800-EXAMPLE', '*#06#', '-', '不明']) assert.equal(phoneUrl(text), undefined);
});

test('メールの宛先に、件名などを紛れ込ませない', () => {
  assert.equal(mailUrl('taro@example.com'), 'mailto:taro@example.com');
  assert.equal(mailUrl('a+b?subject=x@example.com'), 'mailto:a%2Bb%3Fsubject%3Dx@example.com');
  assert.equal(mailUrl('example.com'), undefined);
});

test('空の項目を除き、種類を表示言語に直す', () => {
  const methods = toMethods([{ id: '1', label: 'mobile', value: ' 000-0000 ' }, { id: '2', value: '000' }, { id: '3', value: ' ' }], phoneUrl);
  assert.deepEqual(methods.map((m) => [m.id, m.label, m.value]), [['1', 'mobile', '000-0000'], ['2', 'other', '000']]);
  assert.deepEqual(['mobile', 'other', '推し活用', '_$!<Future>!$_', 'constructor'].map((l) => methodLabel(l, STRINGS.ja)),
    ['携帯', 'その他', '推し活用', 'Future', 'constructor']);
  assert.equal(methodLabel('mobile', STRINGS.en), 'Mobile');
});
