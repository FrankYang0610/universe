varying vec3 surfaceNormal, worldPosition;
varying vec2 tex;
varying vec3 shiftColor;
void main() {
  tex = uv;
  surfaceNormal = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  worldPosition = (modelMatrix * vec4(position, 1.)).xyz;
  float ratio;
  vec3 apparent=projectSource(normalize(worldPosition),ratio);
  shiftColor=spectral(ratio/eyeLapse)*smoothstep(.00001,.12,ratio);
  gl_Position=projectionMatrix*viewMatrix*vec4(apparent*length(worldPosition),1.);
}
