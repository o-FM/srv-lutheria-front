import { useState } from 'react';
import { LIST_PAGE_SIZE, limitList } from '../utils/listLimit';

/** Mostra a lista em blocos de 50; `showMore` revela o próximo bloco. */
export function useListLimit<T>(items: readonly T[], pageSize: number = LIST_PAGE_SIZE) {
  const [limit, setLimit] = useState(pageSize);
  const { visible, hiddenCount } = limitList(items, limit);
  const showMore = () => setLimit((current) => current + pageSize);
  return { visible, hiddenCount, showMore };
}
