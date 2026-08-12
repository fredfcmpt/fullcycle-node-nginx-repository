FROM node:24-alpine

WORKDIR /opt/app

COPY package.json ./
RUN npm install --omit=dev \
    && npm cache clean --force

ENV NODE_ENV=production \
    NODE_PATH=/opt/app/node_modules \
    PORT=3000

WORKDIR /usr/src/app
COPY --chown=node:node index.js ./

USER node

EXPOSE 3000

CMD ["node", "index.js"]
