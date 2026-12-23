// O armazenamento de um Durable Object, imitado com o SQLite do Node: as mesmas consultas, a mesma transação.
import { DatabaseSync } from 'node:sqlite';

export class ArmazemFalso {
  constructor() {
    this.zerar();
    this.alarme = null;
    this.gravacoes = 0;
    const armazem = this;
    this.sql = {
      exec(consulta, ...valores) {
        const frase = armazem.banco.prepare(consulta);
        const le = /^\s*SELECT/i.test(consulta);
        const linhas = le ? frase.all(...valores).map((l) => ({ ...l })) : (frase.run(...valores), []);
        if (!le) armazem.gravacoes++;
        return { toArray: () => linhas, [Symbol.iterator]: () => linhas[Symbol.iterator]() };
      },
      get databaseSize() {
        return armazem.tamanho ?? 4096;
      },
    };
  }
  zerar() {
    this.banco = new DatabaseSync(':memory:');
  }
  transactionSync(fazer) {
    this.banco.exec('BEGIN');
    try {
      const r = fazer();
      this.banco.exec('COMMIT');
      return r;
    } catch (erro) {
      this.banco.exec('ROLLBACK');
      throw erro;
    }
  }
  async deleteAll() {
    this.zerar();
  }
  async setAlarm(quando) {
    this.alarme = quando;
  }
}
