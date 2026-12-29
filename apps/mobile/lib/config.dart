/// URL da API; troque com `--dart-define=API_BASE_URL=...`.
/// O padrão aponta o emulador Android para o host.
const apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:3001',
);
