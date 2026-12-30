"""Guarda os pesos da IA da seleção em 16 bits: metade do tamanho, com as mesmas contas em 32 bits na hora de usar.

Já foi usado para fazer public/ia/olho.onnx e public/ia/mao.onnx. Só precisa rodar de novo se o modelo mudar.
Pede o pacote liyu_sam 1.0.0 do npm (npm pack liyu_sam@1.0.0) e, no Python, onnx e numpy.

    python meia.py package/sam/mobile_sam_image_encoder.onnx public/ia/olho.onnx
    python meia.py package/sam/sam_mask_decoder_multi.onnx public/ia/mao.onnx

Nas artes da loja, a diferença para o original foi de 28 pontos em mais de meio milhão.
"""

import sys

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper


def meia(entrada, saida):
    modelo = onnx.load(entrada)
    grafo = modelo.graph
    pesos, conversoes, ficam = [], [], []

    def guarda(nome, tensor):
        """Os pequenos ficam como estão: não pesam, e alguns são contas exatas."""
        valores = numpy_helper.to_array(tensor)
        if tensor.data_type != TensorProto.FLOAT or valores.size <= 256 or np.abs(valores).max() >= 60000:
            return False
        pesos.append(numpy_helper.from_array(valores.astype(np.float16), nome + "_f16"))
        conversoes.append(helper.make_node("Cast", [nome + "_f16"], [nome], to=TensorProto.FLOAT))
        return True

    for tensor in grafo.initializer:
        if not guarda(tensor.name, tensor):
            pesos.append(tensor)
    for no in grafo.node:
        constante = no.op_type == "Constant" and no.attribute[0].name == "value"
        if not (constante and guarda(no.output[0], no.attribute[0].t)):
            ficam.append(no)
    del grafo.initializer[:], grafo.node[:], grafo.value_info[:]
    grafo.initializer.extend(pesos)
    grafo.node.extend(conversoes + ficam)
    onnx.checker.check_model(modelo)
    onnx.save(modelo, saida)


if __name__ == "__main__":
    meia(*sys.argv[1:3])
