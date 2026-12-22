/** Lista de opções do modo TV. A lista nativa do `<select>` abre fora da página e nem toda TV a entrega ao controle. */
import { Button, Dialog, Stack } from '@juninmd/sonido';
import { openOverlay } from '../ui/overlay.tsx';
import { Icon } from '../ui/icon.tsx';

/** Muda o valor como o usuário mudaria: o React só percebe pelo setter nativo seguido do evento. */
const choose = (select: HTMLSelectElement, value: string): void => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set?.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
};

/** A lista abre na opção atual. No quadro seguinte, porque ao abrir o diálogo foca o botão de fechar. */
const focusWhenOpen = (el: HTMLButtonElement | null): void => {
  if (el) requestAnimationFrame(() => el.focus());
};

export const openTvSelect = (select: HTMLSelectElement): void => {
  const title = select.labels?.[0]?.textContent?.trim() || select.getAttribute('aria-label') || 'Escolha uma opção';
  const options = [...select.options].map((o) => ({ value: o.value, label: o.label, disabled: o.disabled }));
  const current = select.value;
  openOverlay((close) => (
    <Dialog open title={title} onClose={close}>
      <Stack gap="xs" className="tv-options">
        {options.map((o) => (
          <Button
            key={o.value}
            ref={o.value === current ? focusWhenOpen : undefined}
            variant="ghost"
            disabled={o.disabled}
            aria-current={o.value === current ? 'true' : undefined}
            iconEnd={o.value === current ? <Icon name="check" size="sm" /> : undefined}
            onClick={() => {
              close();
              if (o.value !== current) choose(select, o.value);
            }}
          >
            {o.label}
          </Button>
        ))}
      </Stack>
    </Dialog>
  ));
};
