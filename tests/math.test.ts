import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectMath } from '../src/utils/math.ts';

describe('detectMath', () => {
  it('returns false for empty or undefined input', () => {
    assert.equal(detectMath(), false);
    assert.equal(detectMath(''), false);
    assert.equal(detectMath('Plain markdown without math.'), false);
  });

  it('detects inline and block LaTeX delimiters', () => {
    assert.equal(detectMath('Euler identity $e^{i\\pi} + 1 = 0$.'), true);
    assert.equal(detectMath('$$\n\\int_0^1 x^2 \\, dx = \\frac{1}{3}\n$$'), true);
  });

  it('detects math code fences with backticks or tildes', () => {
    assert.equal(detectMath('```math\nx = 1\n```'), true);
    assert.equal(detectMath('  ~~~math\nx = 1\n~~~'), true);
    assert.equal(detectMath('````MATH\nx = 1\n````'), true);
  });

  it('ignores math inside fenced code blocks including 4+ char and unclosed EOF fences', () => {
    assert.equal(detectMath('```js\nconst price = "$x$";\n```'), false);
    assert.equal(detectMath('````md\n```js\n$x$\n```\n````'), false);
    assert.equal(detectMath('````md\n```math\nx\n```\n````'), false);
    assert.equal(detectMath('~~~ts\nconst a = $$x$$;\n~~~'), false);
    assert.equal(detectMath('```ts\nconst unclosed = "$x$";'), false);
  });

  it('does not let mid-line triple backticks hide following math', () => {
    assert.equal(detectMath('Use `foo ``` bar` and then $x + y$.'), true);
    assert.equal(detectMath('Text with ``` mid-line and $x$.\n\n```js\ncode\n```'), true);
  });

  it('strips multi-backtick inline code spans without false positives', () => {
    assert.equal(detectMath('Use `` `$x$` `` in markdown.'), false);
    assert.equal(detectMath('Use ``` $$a + b$$ ``` in markdown.'), false);
    assert.equal(detectMath('Use \\\\`$x$` in markdown.'), false);
    assert.equal(detectMath('Use `` `$x$` `` and real $y$.'), true);
  });

  it('ignores escaped dollar signs and handles CRLF line endings', () => {
    assert.equal(detectMath('Price is \\$100 and \\$200.'), false);
    assert.equal(detectMath('```js\r\nconst x = "$y$";\r\n```\r\nReal $z$.'), true);
    assert.equal(detectMath('```js\r\nconst x = "$y$";\r\n```'), false);
  });
});
