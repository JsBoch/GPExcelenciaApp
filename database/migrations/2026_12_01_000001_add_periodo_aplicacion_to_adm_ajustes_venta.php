<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('adm_ajustes_venta', function (Blueprint $table) {
            $table->string('periodo_aplicacion', 7)->nullable()->index();
        });

        // Ajustes anteriores: los aprobados conservan el mes en el cual surtían
        // efecto originalmente. Los pendientes se proponen para su mes de solicitud:
        // deben ser revisados ANTES de su autorización.
        DB::table('adm_ajustes_venta')
            ->where('estado', 'APROBADO')
            ->whereNotNull('fecha_efectiva')
            ->update(['periodo_aplicacion' => DB::raw("DATE_FORMAT(fecha_efectiva, '%Y-%m')")]);

        DB::table('adm_ajustes_venta')
            ->whereNull('periodo_aplicacion')
            ->whereNotNull('fecha_solicitud')
            ->update(['periodo_aplicacion' => DB::raw("DATE_FORMAT(fecha_solicitud, '%Y-%m')")]);
    }

    public function down(): void
    {
        Schema::table('adm_ajustes_venta', function (Blueprint $table) {
            $table->dropIndex(['periodo_aplicacion']);
            $table->dropColumn('periodo_aplicacion');
        });
    }
};
