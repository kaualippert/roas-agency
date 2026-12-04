import assert from 'node:assert/strict';
import test from 'node:test';
import {defaultTaskCardFields,normalizeTaskCardFields} from '../apps/web/src/task-card-fields';

test('preferências inválidas usam padrão seguro e compacto não depende da seleção',()=>{
 for(const value of [null,undefined,{},'client',['unknown']])assert.deepEqual(normalizeTaskCardFields(value),defaultTaskCardFields);
});
test('seleção vazia é preservada para mostrar somente título',()=>{
 assert.deepEqual(normalizeTaskCardFields([]),[]);
});
test('seleção mantém apenas campos conhecidos sem duplicatas',()=>{
 assert.deepEqual(normalizeTaskCardFields(['tags','client','tags','unknown']),['client','tags']);
});
