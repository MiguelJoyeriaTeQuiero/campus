'use strict';

const {materialHref,materialVideo} = require('./material-links.cjs');

function courseVideoReference(course,id) {
  const legacy=id==='@principal';
  const material=legacy ? null : course.materials?.find(item=>item.id===id && !item.hidden);
  const filename=material?.kind==='file' ? material.name : undefined;
  const href=legacy ? materialHref(course.contentUrl) : filename ? material.id : materialHref(material?.href);
  const video=materialVideo(href,filename);
  if (!video) return null;
  return {source:href,title:legacy?'Material principal':material.title,provider:video.provider};
}

// Old courses display the original link first and the practice workbook last.
function courseLessonOrder(course) {
  const pending=new Set();
  if (materialHref(course.contentUrl)) pending.add('@principal');
  for (const item of course.materials || []) pending.add(item.id);
  if (course.hasPractice) pending.add('@practica');
  const order=[];
  for (const id of course.materialOrder || []) {
    if (pending.delete(id)) order.push(id);
  }
  return order.concat([...pending]);
}

function moveLesson(order,groups,id,direction) {
  const groupOf=new Map();
  for (const group of groups || []) {
    for (const member of group.ids) groupOf.set(member,group);
  }
  const index=order.indexOf(id);
  const step=direction==='up' ? -1 : 1;
  for (let at=index+step; at>=0 && at<order.length; at+=step) {
    if (groupOf.get(order[at])===groupOf.get(id)) {
      const moved=order.slice();
      [moved[at],moved[index]]=[moved[index],moved[at]];
      return moved;
    }
  }
  return order;
}

module.exports={courseLessonOrder,moveLesson,courseVideoReference};
