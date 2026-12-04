Bitácora de Decisiones

# Domingo 29/11

Selección de Tecnologías para Desarrollo:
VS Code
Typescript
Node y Express
React
Vite y Tailwind

- para una arquitectura aislada entre frontend y backend que facilite su escalabilidad con posible reutilización de APIs y comodidad con empaquetado rápido y libertad estética. Descarto el uso de CDN para evitar cambios inesperados en recursos externos y comprometer el sistema a la disponibilidad de servicios externos

# Lunes 30/11

Identidad visual:
Íconos y Mockups corporativos o de oficina
KOGA

- mascota representativa llamada Koga y es un koala con pelaje morado, haciendo alusión al branding color original de Kru

# Martes 01/12

Aspectos clave para lógica de negocio y diseño funcional:

- se creará una plantilla de diccionario en el que se pueda evaluar por grados de confianza qué tan seguro es que un campo se considere dentro de una categoría predefinida en el modelo de Kru, considerando el nombre de la columna y en segunda posición de prioridad al patrón detectado de los datos para dicha columna
- los tipos de error a marcar son: formato (cambio brusco en la estandarización de los datos atributos a una columna, pudiendo subdividirse en error de tipado puntual y en cambio de formato por inconsistencia), faltante (dato vacío sin justificación aparente), referencia o duplicado
- se podrá editar los datos como modificación manual o autorizada y el sistema mantendrá en el historial el valor original para dicho dato editado y una marca discreta de edición
- cuando un archivo de los empleados no indique el atributo de moneda se aplicará (con paso de confirmación) automáticamente la seleccionada por defecto al registrar a la empresa
- el archivo mínimo requerido es el de empleados al agregar a la empresa al sistema, mientras que los bonos, históricos o utilidades pueden subirse/generarse luego
- no se contará con servicios externos (ni LLM) por lo que no se compartirán datos sensibles o comprometedores

# Miércoles 02/12

(corrección de sugerencia de IA) output estara en gitignore por lineamiento de privacidad y asi los archivos generados para cada empresa que se agregó a Koga no quedaran expuestos en el repositorio, los archivos salida solicitados por los archivos de ejemplo se enviaran personalmente a Kru por correo
