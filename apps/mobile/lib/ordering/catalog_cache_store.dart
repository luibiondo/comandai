import 'dart:io';

/// Onde o [CatalogRepository] guarda a última cópia do cardápio (texto JSON).
/// Interface para os testes usarem memória ou uma pasta temporária.
abstract interface class CatalogCacheStore {
  /// Conteúdo salvo, ou `null` se não houver.
  Future<String?> read();

  Future<void> write(String data);
}

/// Cópia em memória (testes).
class MemoryCatalogCacheStore implements CatalogCacheStore {
  MemoryCatalogCacheStore([this.data]);

  String? data;

  @override
  Future<String?> read() async => data;

  @override
  Future<void> write(String data) async => this.data = data;
}

/// Arquivo [fileName] dentro da pasta que [directory] devolve (no app, a
/// pasta de suporte do `path_provider`).
class FileCatalogCacheStore implements CatalogCacheStore {
  FileCatalogCacheStore(this.directory, this.fileName);

  final Future<Directory> Function() directory;
  final String fileName;

  Future<File> _file() async => File('${(await directory()).path}/$fileName');

  @override
  Future<String?> read() async {
    final file = await _file();
    if (!await file.exists()) return null;
    return file.readAsString();
  }

  /// Grava num temporário e renomeia, para uma queda no meio não deixar
  /// meio arquivo.
  @override
  Future<void> write(String data) async {
    final file = await _file();
    await file.parent.create(recursive: true);
    final tmp = File('${file.path}.tmp');
    await tmp.writeAsString(data, flush: true);
    await tmp.rename(file.path);
  }
}
