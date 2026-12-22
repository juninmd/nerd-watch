# Nerd Watch na TV Samsung

Uma casca mínima (como a do [Android](../android/README.md)): pergunta o endereço do seu servidor, guarda e abre o app com o modo TV ligado. O servidor continua no seu computador.

**Por que instalar, se a TV tem navegador?** No navegador da Samsung as setas podem mover um ponteiro em vez de virar tecla, e aí a página não as recebe. Dentro de um app elas chegam como tecla, junto com Voltar e Play/Pause.

> **Estado:** o modo TV e esta casca foram testados no Chromium 120, o motor da linha 2025 (Tizen 9), com os códigos do controle da Samsung. A instalação e o uso numa TV de verdade ainda não foram testados.

## Antes

A TV precisa alcançar o servidor pela rede, com `ACCESS_TOKEN` (ver [Expondo fora do localhost](../README.md#-expondo-fora-do-localhost)). O token é digitado na TV no primeiro acesso, e de novo quando o servidor reinicia.

## Instalar

1. **Na TV:** Apps → Configurações de apps, digite `12345`, ligue o **Modo de desenvolvedor**, informe o IP do computador e reinicie a TV.
2. **No computador:** instale o [Tizen Studio](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html) com as extensões de TV e de certificado. Conecte a TV em *Device Manager → Remote Device Manager*.
3. **Certificado:** em *Certificate Manager*, crie um perfil **Samsung** para **TV** ([passo a passo](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html)). Ele usa a sua conta Samsung e o DUID da TV.
4. **Empacote e instale**, desta pasta:

   ```bash
   tizen package -t wgt -s <perfil> -- .
   sdb devices                                  # mostra o nome da TV
   tizen install -t <nome-da-tv> --name "Nerd Watch.wgt" -- .
   ```

## Controle

| Tecla | O que faz |
|---|---|
| Setas | andam entre tudo que dá para apertar |
| OK | aciona; num campo, abre o teclado |
| Voltar | fecha o que está aberto, sai da tela inteira, volta à tela anterior |
| ← → no vídeo | 10 s; segurando, 30 s por passo |
| ↑ ↓ no vídeo | abrem a barra de controles |
| Play, Pause, ◀◀, ▶▶ | valem em qualquer tela |

Para trocar o servidor, aperte OK enquanto aparece "Abrindo…".
