(cd wake-proxy && npm run build)
sudo cp docker-wakeup.service /etc/systemd/system/docker-wakeup.service
sudo systemctl daemon-reload
sudo systemctl restart docker-wakeup.service
sudo systemctl status docker-wakeup.service
