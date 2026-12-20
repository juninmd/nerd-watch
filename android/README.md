# nerd-watch para Android

Casca nativa (Java, sem dependências além do SDK): um `WebView` que abre o seu servidor nerd-watch.

- **Servidor:** na primeira abertura o app pede o endereço (`https://…` ou `http://IP:7799` na rede local) e o guarda.
  O atalho de toque longo no ícone, **Trocar servidor**, volta a essa tela. Em falha de rede, a tela de erro oferece tentar de novo ou trocar.
- **Acesso:** o servidor só aceita `Host` fora de loopback com `ACCESS_TOKEN` (ver o README da raiz). Em HTTP puro o token
  trafega sem criptografia: use HTTPS fora de casa. Por isso `usesCleartextTraffic` está ligado só para a rede local.
- **Vídeo:** tela cheia vira paisagem pelo sensor e mantém a tela ligada. Com **Transmitir tela / Smart View** do Android o
  vídeo preenche a TV; o envio DLNA do player (servidor e TV no mesmo Wi-Fi) funciona como no navegador.
- **Links de outro site** abrem no navegador do celular; só a origem do servidor fica dentro do app.

## Compilar

Requer JDK 17+ e o Android SDK (plataforma 35). Em `android/`:

```bash
echo "sdk.dir=$ANDROID_HOME" > local.properties   # uma vez; o arquivo é ignorado pelo git
./gradlew testDebugUnitTest lintDebug assembleDebug
# APK em app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

O CI (`.github/workflows/android.yml`) faz o mesmo e publica o APK de debug como artefato. O APK de debug é assinado com a
chave de debug: serve para instalar direto no seu aparelho. Publicar na Play Store exigiria uma chave de release (segredo do
repositório), que não existe aqui.
