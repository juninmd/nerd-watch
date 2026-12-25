import { useEffect, useMemo, useState } from 'react';
import { type AddonBoardDto, listBoards } from '../api/stremio.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { boardLoader, DiscoverRail } from './discover-page.tsx';
import { groupBoards, railsOf } from './discover-model.ts';

/** Quantas prateleiras a busca vazia mostra: o suficiente para escolher sem digitar, sem virar a tela Descobrir. */
export const SHELF_COUNT = 2;

/** Prateleiras dos catálogos instalados (ex.: Popular de filmes e séries) sob o campo de busca vazio. Sem catálogo, nada. */
export function SearchShelves() {
  const [boards, setBoards] = useState<AddonBoardDto[]>([]);
  const load = useMemo(boardLoader, []);
  const { signal } = useAbortable();
  useEffect(() => {
    listBoards(signal)
      .then((list) => !signal.aborted && setBoards(list))
      .catch(() => undefined);
  }, [signal]);
  const shelves = railsOf(groupBoards(boards), SHELF_COUNT);
  return (
    <>
      {shelves.map((board) => (
        <DiscoverRail key={board.key} board={board} load={load} />
      ))}
    </>
  );
}
