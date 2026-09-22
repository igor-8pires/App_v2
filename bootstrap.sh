#!/usr/bin/env bash
# ============================================================================
# bootstrap.sh — Pré-requisitos de sistema numa máquina limpa (Ubuntu/Debian)
# Instala: curl, git, build tools, Node.js 20 LTS + npm, Docker + Compose
# Rode este script ANTES do setup.sh do projeto.
# ============================================================================

set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  SUDO="sudo"
else
  SUDO=""
fi

echo "==> Atualizando pacotes do sistema"
$SUDO apt-get update -y
$SUDO apt-get upgrade -y

echo "==> Instalando dependências básicas"
$SUDO apt-get install -y \
  curl \
  git \
  ca-certificates \
  gnupg \
  build-essential \
  unzip

# ----------------------------------------------------------------------------
# Node.js 20 LTS + npm (via NodeSource)
# ----------------------------------------------------------------------------
echo "==> Instalando Node.js 20 LTS + npm"
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | $SUDO -E bash -
  $SUDO apt-get install -y nodejs
else
  echo "Node.js já instalado: $(node -v)"
fi

echo "==> Atualizando npm para a última versão 10.x"
$SUDO npm install -g npm@10

# ----------------------------------------------------------------------------
# Docker + Docker Compose plugin
# ----------------------------------------------------------------------------
echo "==> Instalando Docker Engine + Compose plugin"
if ! command -v docker >/dev/null 2>&1; then
  $SUDO install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | $SUDO gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  $SUDO chmod a+r /etc/apt/keyrings/docker.gpg

  ARCH="$(dpkg --print-architecture)"
  CODENAME="$(. /etc/os-release && echo "$VERSION_CODENAME")"

  echo \
    "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu ${CODENAME} stable" | \
    $SUDO tee /etc/apt/sources.list.d/docker.list > /dev/null

  $SUDO apt-get update -y
  $SUDO apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

  # Permite rodar docker sem sudo (requer novo login/shell pra valer)
  if [ -n "${SUDO_USER:-}" ]; then
    $SUDO usermod -aG docker "$SUDO_USER"
  else
    $SUDO usermod -aG docker "$(whoami)"
  fi
else
  echo "Docker já instalado: $(docker --version)"
fi

# ----------------------------------------------------------------------------
# Resumo
# ----------------------------------------------------------------------------
echo ""
echo "==> Pré-requisitos instalados:"
echo "Node:   $(node -v)"
echo "npm:    $(npm -v)"
echo "Docker: $(docker --version)"
echo "Compose: $(docker compose version)"
echo ""
echo "IMPORTANTE: para usar Docker sem sudo, faça logout/login (ou 'newgrp docker')."
echo "Próximo passo: rodar o setup.sh para criar o projeto Next.js."
