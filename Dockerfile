FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY web ./web
RUN mkdir /data && chown node:node /data
USER node
ENV PORT=3111 DATA_DIR=/data
EXPOSE 3111
VOLUME ["/data"]
CMD ["node", "--experimental-sqlite", "server/index.js"]
