<?php

namespace App\Http\Controllers;

use App\Services\AjustesVentaService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class AjusteVentaGeneralController extends Controller
{
    public function store(Request $request, AjustesVentaService $service)
    {
        Gate::authorize('ajustes-ventas.registrar');
        $datos = $request->validate([
            'uuid_operacion' => ['required', 'uuid'],
            'idcotizacion' => ['required', 'integer', 'exists:adm_cotizacion,idcotizacion'],
            'tipo_ajuste' => ['required', Rule::in(['REDUCCION', 'AUMENTO'])],
            'motivo' => ['required', 'string', 'max:500'],
            'observaciones' => ['nullable', 'string'],
            'periodo_aplicacion' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'monto_ajuste' => ['required', 'numeric', 'gt:0', 'decimal:0,2', 'max:99999999999999'],
        ]);
        $resultado = $service->registrarGeneral($datos, (int) auth()->id());
        return response()->json($resultado, $resultado['reutilizado'] ? 200 : 201);
    }
}
