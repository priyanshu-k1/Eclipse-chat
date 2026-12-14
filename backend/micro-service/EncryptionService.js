const crypto = require('crypto');
const encryptor = require('file-encryptor');
require('dotenv').config();

const ALGORITHM = 'aes-256-gcm';
const SECRET_KEY = Buffer.from(process.env.MESSAGE_SECRET_KEY, 'hex');
const IV_LENGTH = 16;

// Encrypt
function encryptMessage(text) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, SECRET_KEY, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return { iv: iv.toString('hex'), encryptedData: encrypted, authTag };
}

// Decrypt
function decryptMessage(encryptedData, iv, authTag) {
    const decipher = crypto.createDecipheriv(ALGORITHM, SECRET_KEY, Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}
// File Encryption
function encryptFile(inputPath, outputPath, callback) {
    const options = { key: SECRET_KEY, algorithm: ALGORITHM };
    encryptor.encryptFile(inputPath, outputPath, options, callback);
}
// File Decryption
function decryptFile(inputPath, outputPath, callback) {
    const options = { key: SECRET_KEY, algorithm: ALGORITHM };
    encryptor.decryptFile(inputPath, outputPath, options, callback);
}

module.exports = { encryptMessage, decryptMessage, encryptFile, decryptFile };