import { describe, it, expect } from 'vitest';

/** يحرس ما وُحِّد: لا تعود نافذة مبنية يدوياً ولا سؤال متصفح ولا حقل مقيّد بلا رسالة عربية. */
const files = Object.entries(import.meta.glob('../**/*.jsx', { query: '?raw', import: 'default', eager: true }))
  .filter(([path]) => !path.includes('.test.'));
const CONSTRAINT = /\brequired\b|type="(email|number|url)"|\bminLength=/;

// أطر النوافذ المشتركة، وغطاء قائمة الهاتف، وسلة المتجر (درج جانبي).
const OVERLAYS = ['ModalShell', 'PartsModal', 'Layout', 'CartDrawer'];

/** وسوم الحقول كاملة، مع تخطي «>» داخل {}. */
function fieldTags(source) {
  return [...source.matchAll(/<(?:input|select|textarea)\b/g)].map(({ index }) => {
    let depth = 0;
    let end = index;
    while (depth > 0 || source[end] !== '>') {
      if (source[end] === '{') depth += 1;
      if (source[end] === '}') depth -= 1;
      end += 1;
    }
    return source.slice(index, end);
  });
}

describe('النوافذ والنماذج', () => {
  it('قرأ الملفات', () => expect(files.length).toBeGreaterThan(60));

  it.each(files)('%s', (path, source) => {
    expect(source, 'استخدم confirmAction أو Notice').not.toMatch(/(?<![\w.])(?:window\.)?(?:alert|confirm)\(/);
    if (!OVERLAYS.some((name) => path.endsWith(`/${name}.jsx`))) {
      expect(source, 'استخدم ModalShell أو PartsModal').not.toContain('fixed inset-0');
    }
    if (path.endsWith('/Form.jsx')) return;
    const constrained = fieldTags(source).filter((tag) => CONSTRAINT.test(tag));
    const nativeForm = /<form\b(?![^\n]*noValidate)/.test(source);
    if (nativeForm) expect(constrained, 'استخدم Form').toEqual([]);
    if (!source.includes('<Form ')) return;
    for (const tag of constrained) {
      const id = tag.match(/\bid=(?:"([^"]+)"|\{(`[^`]+`)\})/);
      expect(source, tag.slice(0, 80)).toContain(id[1] ? `<FieldError field="${id[1]}" />` : `<FieldError field={${id[2]}} />`);
    }
  });
});
