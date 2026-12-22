uniform mat3 cameraRotation;
uniform mat4 inverseProjection;
varying vec3 ray;
void main() {
  ray = cameraRotation * (inverseProjection * vec4(position.xy, 1., 1.)).xyz;
  gl_Position = vec4(position.xy, 1., 1.);
}
