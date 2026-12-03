// Подписва статусите от statuses.json с частния ключ (от GitHub secret LICENSE_PRIVATE_KEY_PEM)
// и записва по един публичен JSON файл за всеки код в status/<код>.json. Пуска се от
// .github/workflows/publish.yml - при промяна на statuses.json и на всеки час (за да остават
// подписите "свежи" - виж проверката за давност в license.php).
//
// НЕ пази никаква тайна тук - само частният ключ (в GitHub secret, никога в този файл или в
// репото) може да произведе валиден подпис. Самите кодове и статуси в това репо са публични
// нарочно (не е проблем - без истинския частен ключ никой не може да ги фалшифицира).
const fs = require('fs');
const crypto = require('crypto');

const PRIVATE_KEY_PEM = process.env.LICENSE_PRIVATE_KEY_PEM;
if (!PRIVATE_KEY_PEM) {
    console.error('Липсва LICENSE_PRIVATE_KEY_PEM (GitHub secret) - виж README.txt.');
    process.exit(1);
}

function b64url(buf) {
    return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const statuses = JSON.parse(fs.readFileSync('statuses.json', 'utf8'));
const now = Date.now();

fs.mkdirSync('status', { recursive: true });

// Маха публикувани файлове за кодове, които вече не са в statuses.json.
for (const f of fs.readdirSync('status')) {
    if (!f.endsWith('.json')) continue;
    const code = f.slice(0, -'.json'.length);
    if (!(code in statuses)) {
        fs.unlinkSync(`status/${f}`);
        console.log('Премахнат (вече го няма в statuses.json):', code);
    }
}

for (const [code, entry] of Object.entries(statuses)) {
    const status = entry && entry.status === 'suspended' ? 'suspended' : 'valid';
    const msg = `${code}|${status}|${now}`;
    const signer = crypto.createSign('SHA256');
    signer.update(msg);
    signer.end();
    const sig = b64url(signer.sign(PRIVATE_KEY_PEM)); // DER подпис по подразбиране (съвпада с openssl_sign/openssl_verify)
    fs.writeFileSync(`status/${code}.json`, JSON.stringify({ status, ts: now, sig }));
    console.log('Подписан:', code, '->', status);
}

console.log(`Готово - ${Object.keys(statuses).length} код(а).`);
