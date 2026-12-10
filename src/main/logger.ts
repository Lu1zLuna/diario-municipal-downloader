import { app } from 'electron';
import log from 'electron-log/main';
import * as path from 'node:path';

// No processo principal o import precisa ser de `electron-log/main`,
// senão o objeto é o Logger base e `initialize` não existe (crash no boot).
log.initialize();

log.transports.file.level = 'info';
log.transports.file.maxSize = 5 * 1024 * 1024; // 5MB
log.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}] {text}';

const logDir = path.join(app.getPath('userData'), 'logs');
log.transports.file.resolvePathFn = () => path.join(logDir, 'main.log');

export const logger = log;
