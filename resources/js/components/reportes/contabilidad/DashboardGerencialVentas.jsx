import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Alert, Button, CircularProgress, TextField, MenuItem } from '@mui/material';
import { TrendingUp } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine, Cell } from 'recharts';
import '../../../../css/dashboard-gerencial-ventas.css';

const azul='#0e4f84', verde='#39b54a', rojo='#c62828', amarillo='#fdb515';
const moneda = v => new Intl.NumberFormat('es-GT',{style:'currency',currency:'GTQ'}).format(Number(v));
const eje = v => new Intl.NumberFormat('es-GT',{notation:'compact',maximumFractionDigits:1}).format(v);
const mes = v => new Intl.DateTimeFormat('es-GT',{month:'short',year:'2-digit',timeZone:'UTC'}).format(new Date(`${v}-01T00:00:00Z`));
const actual = () => new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'America/Guatemala'}).formatToParts(new Date()).reduce((a,p)=>({...a,[p.type]:p.value}),{});
const inicial = () => { const {year,month}=actual(); return {desde:`${year}-01`,hasta:`${year}-${month}`,vendedor_id:''}; };
const tip = (v,n) => [moneda(v),n];
function Panel({titulo,nota,children,wide=false}) {return <section className={`gpd-panel ${wide?'gpd-wide':''}`}><h2>{titulo}</h2><p>{nota}</p>{children}</section>;}
function Tabla({rows, mensual=false}) {return <div className="gpd-scroll"><table><thead><tr><th>{mensual?'Mes':'Vendedor'}</th><th>Cotizaciones</th><th>Ventas base</th><th>Aumentos</th><th>Reducciones</th><th>Ajustado provisional</th></tr></thead><tbody>{rows.map(r=><tr key={mensual?r.mes:r.vendedor_id??'sin'}><td>{mensual?mes(r.mes):r.vendedor}</td><td>{r.cantidad}</td>{['ventas','positivos','negativos','total_provisional'].map(k=><td key={k} className={k==='negativos'?'gpd-red':''}>{moneda(r[k])}</td>)}</tr>)}</tbody></table></div>;}
export default function DashboardGerencialVentas(){
 const [f,setF]=useState(inicial), [consulta,setConsulta]=useState(inicial), [data,setData]=useState(null), [vendedores,setVendedores]=useState([]), [loading,setLoading]=useState(true), [error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');setData(null);
 const token=localStorage.getItem('token');
 axios.get('/api/reportes-contabilidad/dashboard-gerencial-ventas',{params:{desde:consulta.desde,hasta:consulta.hasta,...(consulta.vendedor_id?{vendedor_id:consulta.vendedor_id}:{})},headers:{Accept:'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},signal:controller.signal})
 .then(({data:d})=>{if(!controller.signal.aborted){setData(d);setVendedores(d.vendedores);}})
 .catch(e=>{if(!controller.signal.aborted)setError(e.response?.data?.message||'No fue posible consultar el dashboard.');})
 .finally(()=>{if(!controller.signal.aborted)setLoading(false);});return ()=>controller.abort();},[consulta]);
 const change=k=>e=>setF(p=>({...p,[k]:e.target.value}));
 const t=data?.totales; const ranking=data?.por_vendedor||[];
 const composicion=t?[{nombre:'Ventas base',valor:t.ventas,color:azul},{nombre:'Aumentos',valor:t.positivos,color:verde},{nombre:'Reducciones',valor:t.negativos,color:rojo},{nombre:'Resultado',valor:t.total_provisional,color:amarillo}]:[];
 return <main className="gp-module-page gpd"><header className="gpd-header"><TrendingUp size={32}/><div><small>GP EXCELENCIA · GERENCIA</small><h1>Dashboard Gerencial de Ventas y Ajustes</h1><p>Seguimiento del resultado comercial por período y vendedor.</p></div></header>
 <form className="gpd-filtros" onSubmit={e=>{e.preventDefault();setConsulta({...f});}}>
 <TextField label="Desde" type="month" value={f.desde} onChange={change('desde')} InputLabelProps={{shrink:true}} required size="small"/>
 <TextField label="Hasta" type="month" value={f.hasta} onChange={change('hasta')} InputLabelProps={{shrink:true}} required size="small"/>
 <TextField select label="Vendedor" value={f.vendedor_id} onChange={change('vendedor_id')} size="small"><MenuItem value="">Todos</MenuItem>{vendedores.map(v=><MenuItem key={v.id_empleado} value={String(v.id_empleado)}>{v.nombre}{Number(v.estado)!==1?' (inactivo)':''}</MenuItem>)}</TextField>
 <Button type="submit" variant="contained" disabled={loading||!f.desde||!f.hasta||f.desde>f.hasta}>Consultar</Button></form>
 {f.desde>f.hasta&&<Alert severity="warning">El mes inicial debe ser anterior o igual al final.</Alert>}
 {loading&&<div className="gpd-loading"><CircularProgress size={26}/> Consultando información…</div>}{error&&<Alert severity="error">{error}</Alert>}
 {data&&<><p className="gpd-periodo">Período consultado: {mes(consulta.desde)} — {mes(consulta.hasta)} · {consulta.vendedor_id?vendedores.find(v=>String(v.id_empleado)===consulta.vendedor_id)?.nombre:'Todos los vendedores'}</p>
 <Alert severity="warning">Resultado provisional: no utilizar para liquidar comisiones hasta conciliar cotizaciones cuyo importe ya fue modificado. Ventas base según el reporte de pre-facturación, no equivalen a facturación FEL.</Alert>
 <div className="gpd-kpis">{[['Ventas base',t.ventas,azul],['Aumentos aprobados',t.positivos,verde],['Reducciones aprobadas',t.negativos,rojo],['Ventas ajustadas · provisional',t.total_provisional,azul],['Cotizaciones',t.cantidad,azul,true]].map(([n,v,c,count])=><article key={n} style={{borderTopColor:c}}><span>{n}</span><strong style={{color:c}}>{count?v:moneda(v)}</strong></article>)}</div>
 {!t.cantidad&&!t.cantidad_ajustes&&<Alert severity="info">No existen ventas ni ajustes aprobados en este período.</Alert>}
 <div className="gpd-grid">
 <Panel titulo="Evolución mensual de ventas" nota="Identifica crecimiento o disminución y cómo influyen los ajustes autorizados en cada mes."><div className="gpd-chart"><ResponsiveContainer><LineChart data={data.meses}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="mes" tickFormatter={mes}/><YAxis tickFormatter={eje}/><Tooltip formatter={tip} labelFormatter={mes}/><Legend/><ReferenceLine y={0}/><Line dataKey="ventas" name="Ventas base" stroke={azul} strokeWidth={3}/><Line dataKey="total_provisional" name="Ajustado provisional" stroke={verde} strokeWidth={3}/></LineChart></ResponsiveContainer></div></Panel>
 <Panel titulo="Ajustes positivos y negativos" nota="Identifica los meses con mayores correcciones comerciales y su impacto monetario."><div className="gpd-chart"><ResponsiveContainer><BarChart data={data.meses}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="mes" tickFormatter={mes}/><YAxis tickFormatter={eje}/><Tooltip formatter={tip} labelFormatter={mes}/><Legend/><ReferenceLine y={0}/><Bar dataKey="positivos" name="Aumentos" fill={verde}/><Bar dataKey="negativos" name="Reducciones" fill={rojo}/></BarChart></ResponsiveContainer></div></Panel>
 <Panel wide titulo="Ranking comercial por vendedor" nota="Compara ventas base y resultado ajustado provisional, ordenado de mayor a menor. La diferencia entre barras representa el efecto neto de los ajustes.">{ranking.length?<div className="gpd-scroll"><div style={{height:Math.max(260,ranking.length*65+70),minWidth:520}}><ResponsiveContainer><BarChart layout="vertical" data={ranking}><CartesianGrid strokeDasharray="3 3"/><XAxis type="number" tickFormatter={eje}/><YAxis type="category" dataKey="vendedor" width={180} tick={{fontSize:11}}/><Tooltip formatter={tip}/><Legend/><ReferenceLine x={0}/><Bar dataKey="ventas" name="Ventas base" fill={azul}/><Bar dataKey="total_provisional" name="Ajustado provisional" fill={verde}/></BarChart></ResponsiveContainer></div></div>:<p>Sin movimientos.</p>}</Panel>
 <Panel wide titulo="Composición del resultado comercial" nota="Las ventas base más los aumentos y menos las reducciones forman el resultado provisional. Las barras muestran importes independientes, no partes de un total."><div className="gpd-chart"><ResponsiveContainer><BarChart data={composicion}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="nombre" tick={{fontSize:11}}/><YAxis tickFormatter={eje}/><Tooltip formatter={tip}/><ReferenceLine y={0}/><Bar dataKey="valor" name="Importe">{composicion.map(r=><Cell key={r.nombre} fill={r.color}/>)}</Bar></BarChart></ResponsiveContainer></div><p className="gpd-formula">{moneda(t.ventas)} + {moneda(t.positivos)} − {moneda(Math.abs(t.negativos))} = <strong>{moneda(t.total_provisional)}</strong></p></Panel>
 <Panel wide titulo="Resumen por vendedor" nota="Incluye vendedores con ajustes de cotizaciones de meses anteriores, incluso sin ventas nuevas."><Tabla rows={ranking}/></Panel><Panel wide titulo="Resumen mensual" nota="Los ajustes se asignan al mes comercial seleccionado, no a la fecha de aprobación."><Tabla rows={data.meses} mensual/></Panel></div></>}
 </main>;
}
