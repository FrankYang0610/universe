varying vec3 surfaceNormal, worldPosition;
varying vec2 tex;
void main() {
  tex = uv;
  surfaceNormal = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  worldPosition = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(worldPosition, 1.);
}
