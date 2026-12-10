# Pijat Margaasih Worker

Cloudflare Worker entrypoint: `pijat-margaasih/worker/patient-api.js`.

Password hashing is configured for 100000 PBKDF2 iterations to stay within the Workers Web Crypto limit.
