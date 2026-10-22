import {createBackup,restoreCopy} from './backup.mjs';
const [command,source,target]=process.argv.slice(2);
if(command==='restore'&&source&&target)console.log('Cópia restaurada e verificada:',await restoreCopy(source,target));
else if(command==='create')console.log('Backup verificado:',await createBackup(source||'.data/comanda-facil.sqlite',target||'.data/backups'));
else {console.error('Uso: node server/backup-cli.mjs create [banco] [pasta]\nOu: node server/backup-cli.mjs restore backup.sqlite destino-novo.sqlite');process.exitCode=1}
