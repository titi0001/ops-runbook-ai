.PHONY: install dev test lint format typecheck eval build run

install:
	npm install

dev:
	npm run dev

test:
	npm test

lint:
	npm run lint

format:
	npm run format

typecheck:
	npm run typecheck

eval:
	npm run eval

build:
	npm run build

run: build
	npm start
