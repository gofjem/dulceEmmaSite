import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { PrismaClient, TaskAssignee } from '@prisma/client';
import { hashPassword } from './modules/auth/password';

async function main() {
  const prisma = new PrismaClient();
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    if (await prisma.user.count() > 0) {
      throw new Error('Ya existen cuentas. El asistente de inicio no modifica usuarios existentes.');
    }
    const accounts: Array<{ username: string; displayName: string; assignee: TaskAssignee; passwordHash: string }> = [];
    for (const [assignee, role] of [[TaskAssignee.YOU, 'primer usuario'], [TaskAssignee.WIFE, 'segundo usuario']] as const) {
      const displayName = (await terminal.question('Nombre para mostrar (' + role + '): ')).trim();
      const username = (await terminal.question('Usuario (' + role + '): ')).trim().toLowerCase();
      const password = await terminal.question('Contrasena de 12 caracteres o mas (' + role + '): ');
      if (!displayName || !/^[a-z0-9._-]{3,80}$/.test(username) || password.length < 12 || password.length > 128) {
        throw new Error('Datos invalidos: indica nombre, usuario de 3-80 caracteres y contrasena de 12-128 caracteres.');
      }
      accounts.push({ displayName, username, assignee, passwordHash: await hashPassword(password) });
    }
    await prisma.user.createMany({ data: accounts });
    stdout.write('Cuentas creadas. Guarda las contrasenas en un lugar seguro.\n');
  } finally {
    terminal.close();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'No se pudieron crear las cuentas.');
  process.exitCode = 1;
});
