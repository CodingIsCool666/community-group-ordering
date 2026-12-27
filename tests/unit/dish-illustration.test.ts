import assert from 'node:assert/strict';
import test from 'node:test';
import { dishIllustration } from '../../src/components/menu/dish-illustration';

test('only use dish illustrations for recognizable names, never the whole category', () => {
  assert.equal(dishIllustration('Pork dumplings 豬肉水餃'), '0% 0%');
  assert.equal(dishIllustration('Vegetable buns 蔬菜包'), '50% 0%');
  assert.equal(dishIllustration('豬肉高麗菜餡餅'), '100% 0%');
  assert.equal(dishIllustration('馄饨'), '0% 50%');
  assert.equal(dishIllustration('Scallion pancakes'), '50% 50%');
  assert.equal(dishIllustration('涼拌小黃瓜'), '100% 50%');
  assert.equal(dishIllustration('Beef noodles'), '0% 100%');
  assert.equal(dishIllustration('Red bean cake'), '50% 100%');
  assert.equal(dishIllustration('韭菜盒子'), '100% 100%');
  assert.equal(dishIllustration('辣椒醬'), undefined);
  assert.equal(dishIllustration('Chili oil'), undefined);
});
