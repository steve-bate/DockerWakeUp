#!/usr/bin/sh

sudo systemctl stop docker-wakeup.service
sudo systemctl disable docker-wakeup.service
sudo rm /etc/systemd/system/docker-wakeup.service
sudo systemctl daemon-reload
sudo systemctl reset-failed
