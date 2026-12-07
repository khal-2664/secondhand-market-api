# secondhand-market-api

REST API NestJS cho mini-project he thong mua ban do cu (hoc phan NestJS).

## Chay kiem thu

- `npm test`: unit test, khong can co so du lieu
- `npm run test:cov`: unit test kem bao cao do phu trong `coverage/`
- `npm run test:e2e`: test dau-cuoi, goi API that qua HTTP, can co so du lieu rieng

Dung co so du lieu test tu migration (khong chay e2e tren co so du lieu phat trien):

```bash
docker compose exec db createdb -U postgres secondhand_market_test
DB_NAME=secondhand_market_test npm run migration:run
docker compose exec -T db psql -U postgres -d secondhand_market_test < scripts/seed-categories.sql
DB_NAME=secondhand_market_test npm run test:e2e
```

Tren cmd.exe: `set DB_NAME=secondhand_market_test&& npm run test:e2e` (khong co dau cach truoc `&&`).
