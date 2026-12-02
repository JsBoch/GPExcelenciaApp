<?php

namespace App\Http\Controllers;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DashboardGerencialVentasController extends Controller
{
    public function index(Request $request)
    {
        // =========================================================
        // AUTORIZACIÓN DEL DASHBOARD GERENCIAL
        // =========================================================

        $usuario = $request->user();

        abort_unless($usuario, 401, 'Usuario no autenticado.');

        $usuario->loadMissing('perfiles.opciones');

        $tienePermiso = $usuario->perfiles->contains(
            function ($perfil) {
                return $perfil->opciones->contains(
                    'nombre',
                    'Dashboard Gerencial de Ventas'
                );
            }
        );

        abort_unless(
            $tienePermiso,
            403,
            'No tiene permisos para consultar el Dashboard Gerencial.'
        );

        // =========================================================
        // CONTINÚA EL CÓDIGO EXISTENTE DEL DASHBOARD
        // =========================================================

        $f = $request->validate([
            'desde' => 'required|date_format:Y-m',
            'hasta' => 'required|date_format:Y-m|after_or_equal:desde',
            'vendedor_id' => 'nullable|integer|exists:adm_empleados,id_empleado',
        ]);
        $inicio = CarbonImmutable::createFromFormat('!Y-m', $f['desde']);
        $fin = CarbonImmutable::createFromFormat('!Y-m', $f['hasta'])->addMonth();
        if ($fin->greaterThan($inicio->addMonths(36))) {
            throw ValidationException::withMessages(['hasta' => 'Seleccione hasta 36 meses.']);
        }
        $id = $f['vendedor_id'] ?? null;
        // No elegir arbitrariamente un vendedor si existen asociaciones ambiguas.
        if (DB::table('adm_empleados')->select('iduser')->whereNotNull('iduser')->where('iduser', '>', 0)
            ->groupBy('iduser')->havingRaw('COUNT(*) > 1')->exists()
        ) {
            abort(409, 'Existen usuarios asociados a varios empleados. Revise la asignación antes de consultar.');
        }
        $empleados = DB::table('adm_empleados')->where('iduser', '>', 0)
            ->select('id_empleado', 'nombre', 'iduser', 'estado')->orderBy('nombre')->get();
        $base = DB::table('adm_cotizacion as ac')
            ->leftJoin('adm_empleados as ae', function ($j) {
                $j->on('ae.iduser', '=', 'ac.idusuario')->where('ae.iduser', '>', 0);
            })->when($id !== null, fn($q) => $q->where('ae.id_empleado', $id));
        $ventas = (clone $base)->join('clientes as c', 'c.idcliente', '=', 'ac.idcliente')
            ->join('adm_tipo_pago as atp', 'atp.idtipopago', '=', 'ac.idtipopago')
            ->where('ac.estado', '>', 0)
            ->where('ac.fecha_prefacturacion', '>=', $inicio->toDateString())
            ->where('ac.fecha_prefacturacion', '<', $fin->toDateString())
            ->selectRaw("DATE_FORMAT(ac.fecha_prefacturacion, '%Y-%m') as mes, ae.id_empleado as vendedor_id, COUNT(*) as cantidad, COALESCE(SUM(ac.total),0) as ventas")
            ->groupBy('mes', 'ae.id_empleado')->get();
        $ajustes = (clone $base)->join('adm_ajustes_venta as a', 'a.idcotizacion', '=', 'ac.idcotizacion')
            ->where('a.estado', 'APROBADO')->whereBetween('a.periodo_aplicacion', [$f['desde'], $f['hasta']])
            ->selectRaw('a.periodo_aplicacion as mes, ae.id_empleado as vendedor_id, COUNT(*) as cantidad_ajustes, SUM(CASE WHEN a.diferencia > 0 THEN a.diferencia ELSE 0 END) as positivos, SUM(CASE WHEN a.diferencia < 0 THEN a.diferencia ELSE 0 END) as negativos')
            ->groupBy('a.periodo_aplicacion', 'ae.id_empleado')->get();
        $zero = ['ventas' => 0, 'positivos' => 0, 'negativos' => 0, 'cantidad' => 0, 'cantidad_ajustes' => 0];
        $meses = [];
        $ranking = [];
        $total = $zero;
        for ($m = $inicio; $m->lessThan($fin); $m = $m->addMonth()) {
            $meses[$m->format('Y-m')] = $zero;
        }
        $nombres = $empleados->keyBy('id_empleado');
        foreach ([$ventas, $ajustes] as $grupo) {
            foreach ($grupo as $r) {
                $key = $r->vendedor_id === null ? 'sin' : 'v' . $r->vendedor_id;
                $ranking[$key] ??= $zero + ['vendedor_id' => $r->vendedor_id, 'vendedor' => $nombres->get($r->vendedor_id)->nombre ?? 'Sin vendedor asignado'];
                foreach ($zero as $campo => $_) {
                    // Acumular en centavos enteros; los conteos no son moneda.
                    $valor = (int) round(($r->$campo ?? 0) * (str_starts_with($campo, 'cantidad') ? 1 : 100));
                    $meses[$r->mes][$campo] += $valor;
                    $ranking[$key][$campo] += $valor;
                    $total[$campo] += $valor;
                }
            }
        }
        $formato = static function ($r) {
            $r['total_provisional'] = ($r['ventas'] + $r['positivos'] + $r['negativos']) / 100;
            foreach (['ventas', 'positivos', 'negativos'] as $k) $r[$k] /= 100;
            return $r;
        };
        $series = [];
        foreach ($meses as $mes => $r) $series[] = $formato($r + ['mes' => $mes]);
        $ranking = array_values(array_map($formato, $ranking));
        usort($ranking, fn($a, $b) => ($b['total_provisional'] <=> $a['total_provisional']) ?: strcmp($a['vendedor'], $b['vendedor']));
        return response()->json(['filtros' => $f, 'totales' => $formato($total), 'meses' => $series, 'por_vendedor' => $ranking, 'vendedores' => $empleados->map(fn($e) => ['id_empleado' => $e->id_empleado, 'nombre' => $e->nombre, 'estado' => $e->estado])->values()]);
    }
}
