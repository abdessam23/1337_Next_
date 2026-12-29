NAME = ft_transcendence

all:up

setup:
	python3 tools/setup-dev.py
	mkdir -p devops/logs
	touch devops/logs/logs.txt
	touch devops/logs/logs_prod.txt

up: setup
	docker compose up --build -d

down:
	docker compose down

start:
	docker compose start

stop:
	docker compose stop
clean:
	docker compose down -v

fclean: clean
	docker compose down --rmi all

deploy:
	docker compose -f docker-compose.prod.yml up --build -d
fclean-prod:
	docker compose -f docker-compose.prod.yml down -v --rmi all
re: fclean up

.PHONY: all setup up down clean fclean re
