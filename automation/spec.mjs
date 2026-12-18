import {z} from 'zod';

const obj=z.strictObject, text=z.string().max(256), name=text.min(1), id=name,
 coord=z.number().min(-1e7).max(1e7), pos=z.number().positive().max(1e6),
 xy=z.array(coord).length(2), line=z.array(xy).min(2).max(50000),
 unit=z.number().min(0).max(1), hex=z.string().regex(/^#[a-f0-9]{6}$/i),
 rings=z.array(z.array(xy).min(3).max(50000)).min(1).max(4096)
   .describe('List of polygon rings; each ring has at least three [x,y] vertices. Even-odd filling.'),
 style=z.enum(['solid','dash','dot','road','rail','route']),
 attrs=z.record(z.string().max(100),z.union([z.string().max(4096),z.number(),z.boolean()])),
 tag={id:id.optional(),name:text.optional(),color:hex.optional(),attrs:attrs.optional()},
 surface=z.enum(['湿地','旱区','针叶林','阔叶林','草原','冰原','沙丘']),
 width=pos.optional(), label={...tag,at:xy,text,size:pos.optional()},
 hydro={width,radii:z.array(pos).min(2).max(50000).optional()},
 relief={r:pos.min(.01).optional(),high:z.union([unit,z.array(unit).min(1).max(1024)]).optional(),
 steep:unit.optional(),side:z.number().min(-1).max(1).optional()},
 polyMode=z.enum(['add','cut','replace']).optional();
const op=(op,fields)=>obj({op:z.literal(op),...fields});
const change=z.discriminatedUnion('op',[
 op('land',{rings}),op('sea',{rings}),
 op('warp',{from:xy,to:xy,radius:pos.min(.01)}),
 op('region',{...tag,name,parent:id.optional(),rings,kind:text.optional()}),
 op('area',{id,mode:polyMode,rings}),
 op('lake',{...tag,rings}),op('biome',{...tag,rings,style:surface}),
 op('river',{...tag,pts:line,...hydro}),op('ridge',{...tag,pts:line,...relief}),
 op('border',{...tag,pts:line,width,role:name.optional()}),
 op('marker',{...label,icon:name.optional()}),op('label',label),
 op('layer',{name,id:id.regex(/^v_[a-zA-Z0-9_-]+$/),kind:z.enum(['point','line','polygon']),style:style.optional(),color:hex.optional(),width}),
 op('vector',{...tag,layerId:id,at:xy.optional(),pts:line.optional(),rings:rings.optional()}),
 op('road',{...tag,pts:line,width,style:z.enum(['road','rail','route']).optional()}),
 op('path',{id,pts:line,...hydro}),
 op('move',{id,delta:xy}),
 op('properties',{id,patch:obj({name:text.optional(),text:text.optional(),color:hex.optional(),attrs:attrs.optional(),
   icon:name.optional(),size:pos.optional(),...relief})}),
 op('delete',{id}),
 op('legend',{visible:z.boolean(),title:text.optional(),notes:z.string().max(2000).optional()}),
 op('elevation',{resolution:z.int().min(16).max(400).optional(),peak:pos.optional(),seed:z.int().min(0).max(2147483647).optional()}),
 op('streams',{minCells:z.int().min(2).max(1000000)})
]);
const box=z.array(coord).length(4).refine(b=>b[2]>0&&b[3]>0,'Expected positive width and height')
 .describe('[left,top,width,height] in map units, positive dimensions, y increases downward');
const file=name.describe('Project basename including .atlas. No subdirectories.');
const revision=z.string().regex(/^[a-f0-9]{64}$/).describe('Exact revision from inspect or the previous successful write.');
const page={offset:z.int().min(0).optional(),limit:z.int().min(1).max(500).optional()};
const transaction={file,revision,label:name,operations:z.array(change).min(1).max(256)};
const frame={box:box.optional(),pixels:z.int().min(128).max(4096).optional(),focus:id.optional()};
export const tools={
 projects:['List .atlas files in the configured folder only.',obj({})],
 create:['Create a new file. Never overwrites. Choose a lesson or a blank world.',obj({file,title:name.optional(),
   example:z.enum(['coast','district','river','trains','eras']).optional(),width:pos.optional(),height:pos.optional(),km:pos.optional()})],
 inspect:['Read current revision, map scale, layers, protected rectangles, regions, feature counts, elevation and symbols.',obj({file})],
 query:['Find objects by id, name substring, type, layer or rectangle. geometry=true includes editable vertices. id="@land" returns coastline rings. at samples a point including ownership, lakes and elevation.',obj({file,id:id.optional(),type:name.optional(),name:text.optional(),layer:id.optional(),box:box.optional(),at:xy.optional(),geometry:z.boolean().optional(),...page})],
 audit:['Check region overlaps and containment, rivers, coast, unconnected outlets and DEM rises. Warnings are not automatic corrections.',obj({file,riseMetres:z.number().nonnegative().optional(),...page})],
 render:['Return a PNG of all or part of a project. Optionally export a new .png or .svg in the same directory.',obj({file,...frame,output:name.optional()})],
 preview:['Simulate an entire edit and return a PNG plus audit without writing. Coordinates are map units. Paths run upstream to downstream. Assign ids to reference new objects in later operations.',obj({...transaction,...frame})],
 apply:['Commit one named, reversible batch using the exact revision. land adds dry surface, sea cuts it. area edits a polygon by id. region siblings transfer coverage. river width is mouth diameter. Locks cannot be bypassed.',obj(transaction)],
 history:['List named commits with immutable snapshot hashes (newest first).',obj({file,...page})],
 restore:['Restore an existing historical revision as a new commit. Omit target to undo one batch. Requires the current revision.',obj({file,revision,target:revision.optional()})]
};
// Lock management stays on the human side, outside the MCP tool list.
export const protection=obj({file,add:obj({name,box}).optional(),remove:name.optional()})
 .refine(a=>Boolean(a.add)!==Boolean(a.remove),'Provide either add or remove.');
export const writes=new Set(['apply','restore','create']);
export function parse(method,input){
 const schema=method==='protect'?protection:tools[method]?.[1];
 if(!schema)throw Error('Unknown command: '+method);
 const r=schema.safeParse(input);
 if(!r.success)throw Error(r.error.issues.slice(0,4).map(i=>i.path.join('.')+' '+i.message).join('\n'));
 return r.data
}
export function schemaFor(method){
 const {$schema,...schema}=z.toJSONSchema(tools[method][1],{target:'draft-7',io:'input'});
 return schema
}
