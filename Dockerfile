ARG NODE_IMAGE=node:22-alpine

FROM $NODE_IMAGE AS base
WORKDIR /app
RUN apk --no-cache add dumb-init
RUN mkdir -p /app && chown node:node /app
USER node

FROM base AS deps
COPY --chown=node:node ./package*.json ./
RUN npm ci && npm cache clean --force

FROM deps AS dev
COPY --chown=node:node . .
CMD ["dumb-init", "npm", "run", "start:dev"]

FROM dev AS build
RUN npm run build && npm prune --omit=dev

FROM base AS production
WORKDIR /app
ENV APP_PORT=8080
COPY --chown=node:node --from=build /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node . .
EXPOSE $APP_PORT
CMD ["dumb-init", "node", "dist/main"]
