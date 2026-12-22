# Carrinho e moto em 3D

Scripts que geram as imagens de `web/src/assets/veiculos`. O app não depende desta pasta para funcionar: ela só serve para mudar o desenho.

| Arquivo | O que faz |
|---|---|
| `car.py`, `moto.py` | Forma, cores e rosto de cada veículo |
| `acc.py` | Boné, coroa, antena e óculos |
| `scene.py` | Rua, árvores e cidade, em três climas (dia, tarde, folga) |
| `studio.py` | Materiais, luzes, câmera, camadas e quadros do giro das rodas |
| `sdf.py` | Funções de forma e criação da malha |
| `post.py` | Ajusta a sombra, embute o brilho do LED e converte para WebP |

## Gerar de novo

Precisa de Python 3.13 e, do jeito que está, de um Mac com chip Apple (usa a placa de vídeo pelo Metal, veja `reset()` em `studio.py`). Leva poucos minutos.

```bash
cd design/veiculos-3d
python3.13 -m venv .venv && .venv/bin/pip install bpy pillow scikit-image
mkdir -p png
CORES='{"azul":"#1f5fdc","verde":"#0fa28f","laranja":"#f0642a","roxo":"#7a45e6","dourado":"#e0a312"}'
.venv/bin/python car.py .008 960 80 "$PWD/png/carro" "$CORES"
.venv/bin/python moto.py .008 960 80 "$PWD/png/moto" "$CORES"
.venv/bin/python scene.py 2.4 72 "$PWD/png/cena"
.venv/bin/python post.py png ../../web/src/assets/veiculos
```

Rode um comando de cada vez: dois ao mesmo tempo podem esgotar a memória de vídeo.

`car.py` e `moto.py` mostram no fim uma linha `RODAS` com a posição de cada roda. Copie os valores para `wheels`, em `Vehicle.jsx`.

Para um rascunho rápido, use `.011 640 40` no lugar de `.008 960 80`.

A câmera dos veículos e a da rua são a mesma. Se mudar uma, mude a outra e confira as posições em `web/src/components/home/Vehicle.jsx`.
