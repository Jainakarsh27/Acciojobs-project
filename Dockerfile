FROM node:24-alpine
WORKDIR /app
COPY package.json server.js http-app.js socket-hub.js ./
COPY public ./public
ENV PORT=3000 DB_PATH=/app/data/krikbuzz.sqlite
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 3000
CMD ["node","server.js"]
