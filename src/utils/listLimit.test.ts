import { describe, expect, it } from 'vitest';
import { LIST_PAGE_SIZE, limitList } from './listLimit';

describe('limitList', () => {
  it('mostra até o limite e conta o que ficou de fora', () => {
    const items = Array.from({ length: 120 }, (_, i) => i);
    const { visible, hiddenCount } = limitList(items, LIST_PAGE_SIZE);
    expect(visible).toHaveLength(50);
    expect(visible[49]).toBe(49);
    expect(hiddenCount).toBe(70);
  });

  it('lista menor que o limite: tudo visível, nada escondido', () => {
    expect(limitList([1, 2, 3], 50)).toEqual({ visible: [1, 2, 3], hiddenCount: 0 });
  });
});
