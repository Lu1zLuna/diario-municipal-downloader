import { app } from 'electron';
import log from 'electron-log';
import * as path from 'node:path';

// Configurar logger
log.initialize({ preload: true });

log.transports.file.level = 'info';
log.transports.file.maxSize = 5 * 1024 * 1024; // 5MB
log.transports.file.maxFiles = 7; // Manter últimos 7 dias
log.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}] {text}';

const logDir = path.join(app.getPath('userData'), 'logs');
log.transports.file.resolvePathFn = () => path.join(logDir, 'main.log');

export const logger = log;