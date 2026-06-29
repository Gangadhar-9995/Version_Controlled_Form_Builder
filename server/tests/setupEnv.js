process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-thirty-two-characters';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-thirty-two-characters';
process.env.LOG_LEVEL = 'silent';
process.env.MONGOMS_DOWNLOAD_DIR = '../.cache/mongodb-binaries';
