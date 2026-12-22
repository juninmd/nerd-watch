# 0008. Menu em seis destinos com abas

**Status:** substituída em parte pela [0011](0011-frontend-refeito.md) (o menu lateral saiu; as abas por seção continuam)

## Contexto
O menu tinha 16 itens em 4 grupos. Conexões, Credenciais, Addons, Dados e Ajustes eram cinco entradas para "configurar"; Listas, Diário e Estatísticas eram irmãs da Biblioteca.

## Decisão
Seis destinos no menu (Início, Biblioteca, Agenda, Explorar, Canais, Ajustes). As telas irmãs continuam com a mesma rota e aparecem como abas (`SECTIONS` em `app/nav-model.ts`, desenhadas por `app/section-tabs.tsx` com o `SubTabs` do Sonido).

## Consequências
- Nenhuma rota mudou, então links salvos e favoritos seguem valendo; o atalho `g + letra` de cada tela antiga também.
- Telas filhas (ficha do título, `/addons/<id>`, player) não mostram abas.
- Tela nova entra como aba em `SECTIONS` ou como destino em `NAV_GROUPS`; o teste `nav-model` cobre as duas listas.
