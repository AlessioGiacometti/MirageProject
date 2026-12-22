# L'API di Mirage: un solo file, senza pacchetti da installare
FROM node:24-alpine
ENV NODE_ENV=production TZ=Europe/Rome MIRAGE_DB=/dati/mirage.db
RUN mkdir /dati && chown node:node /dati
COPY api/index.js /app/index.mjs
USER node
VOLUME /dati
CMD ["node", "--disable-warning=ExperimentalWarning", "/app/index.mjs"]
