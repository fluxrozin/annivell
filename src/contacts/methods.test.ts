import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STRINGS } from '../i18n/strings.ts';
import { dialNumber, mailActions, methodLabel, phoneActions, toMethods } from './methods.ts';

test('電話番号は数字だけにして渡し、数字にできない番号ではかけない', () => {
  assert.equal(dialNumber('000-0000-0000'), '00000000000');
  assert.equal(dialNumber('+81 (0) 00.0000.0000'), '+810000000000');
  assert.equal(dialNumber('０００－００００－００００'), '00000000000');
  assert.equal(dialNumber('00-0000-0000 内線12'), '0000000000');
  assert.equal(dialNumber('000-0000 ext. 5'), '0000000');
  assert.equal(dialNumber('\u202a000-0000\u202c'), '0000000');
  for (const text of ['1-800-EXAMPLE', '*#06#', '-', '不明']) assert.equal(dialNumber(text), undefined);
});

test('メールの宛先に、件名などを紛れ込ませない', () => {
  assert.equal(mailActions('taro@example.com')[0]?.url, 'mailto:taro@example.com');
  assert.equal(mailActions('a+b?subject=x@example.com')[0]?.url, 'mailto:a%2Bb%3Fsubject%3Dx@example.com');
  assert.deepEqual(mailActions('example.com'), []);
});

test('空の項目を除き、種類を表示言語に直す', () => {
  const methods = toMethods([{ id: '1', label: 'mobile', value: ' 000-0000 ' }, { id: '2', value: '000' }, { id: '3', value: ' ' }], phoneActions);
  assert.deepEqual(methods.map((m) => [m.id, m.label, m.value]), [['1', 'mobile', '000-0000'], ['2', 'other', '000']]);
  assert.deepEqual(['mobile', 'other', '推し活用', '_$!<Future>!$_', 'constructor'].map((l) => methodLabel(l, STRINGS.ja)),
    ['携帯', 'その他', '推し活用', 'Future', 'constructor']);
  assert.equal(methodLabel('mobile', STRINGS.en), 'Mobile');
});

test('番号の種類に合わせて、できることを変える', () => {
  const kinds = (value: string, label: string) => phoneActions(value, label).map((action) => action.url);
  assert.deepEqual(kinds('000-0000', 'mobile'), ['tel:0000000', 'sms:0000000']);
  for (const label of ['faxHome', 'faxWork', 'otherFax', 'Fax', 'ＦＡＸ', '会社ファックス']) assert.deepEqual(kinds('000-0000', label), ['tel:0000000']);
  assert.deepEqual(kinds('1-800-EXAMPLE', 'work'), []);
});
