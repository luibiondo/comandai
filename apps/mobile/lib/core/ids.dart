import 'package:uuid/uuid.dart';

const _uuid = Uuid();

/// Novo id UUID v7. Gere uma vez por intenção do usuário e reaproveite nos reenvios.
String newId() => _uuid.v7();
